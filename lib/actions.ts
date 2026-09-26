"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { computeLockout, PIN_LENGTH, PIN_REGEX } from "./auth-policy";
import {
  decrypt,
  deriveKEK,
  encrypt,
  unwrapMasterKey,
  verifyPin,
  type KdfParams,
} from "./crypto";
import { db } from "./db";
import { evaluatePassword } from "./password-strength";
import {
  cacheVaultKey,
  createSession,
  destroySession,
  extendSession,
  getSessionKey,
  isCold,
  fullLogout as sessionFullLogout,
} from "./session";
import type {
  AuthType,
  VaultEntryDetail,
  VaultEntrySummary,
  VaultPreferences,
} from "./types";
import {
  DEFAULT_LOGO_ICON,
  DEFAULT_VAULT_NAME,
} from "./vault-branding";
import { DEFAULT_THEME_PRESET } from "./vault-theme";
import {
  getConfig,
  logoIconSchema,
  themePresetSchema,
  vaultNameSchema,
  type ConfigRow,
} from "./vault-config";

const ENTRY_PAYLOAD_VERSION = 1;

type EntryRow = {
  id: number;
  payload_ciphertext: string;
  payload_iv: string;
  created_at: number;
  updated_at: number;
};

const pinSchema = z
  .string()
  .regex(PIN_REGEX, `PIN must be ${PIN_LENGTH} digits`);

const httpUrlSchema = z
  .string()
  .trim()
  .max(2048, "Website URL is too long")
  .optional()
  .transform((value) => (value ? value : undefined))
  // Accept bare domains ("youtube.com") by defaulting to https://.
  .transform((value) =>
    value && !/^https?:\/\//i.test(value) ? `https://${value}` : value,
  )
  .refine(
    (value) => !value || isHttpUrl(value),
    "Website must start with http:// or https://",
  );

const entryInputSchema = z.object({
  serviceName: z.string().trim().min(1, "Service name is required").max(120),
  serviceUrl: httpUrlSchema,
  authType: z.enum(["email", "username"]),
  identifier: z.string().trim().min(1, "Identifier is required").max(320),
  password: z.string().min(1, "Password is required").max(4096),
  notes: z
    .string()
    .max(10000, "Notes are too long")
    .optional()
    .transform((value) => {
      const trimmed = value?.trim();
      return trimmed ? trimmed : undefined;
    }),
  hideIcon: z.boolean().optional(),
});

const idSchema = z.coerce
  .number()
  .int()
  .positive()
  .max(Number.MAX_SAFE_INTEGER);

const vaultPreferencesSchema = z.object({
  logoIcon: logoIconSchema.optional(),
  vaultName: vaultNameSchema.optional(),
  themePreset: themePresetSchema.optional(),
});

const entryPayloadSchema = z.object({
  v: z.literal(ENTRY_PAYLOAD_VERSION),
  serviceName: z.string().min(1).max(120),
  serviceUrl: z.string().max(2048).nullable(),
  authType: z.enum(["email", "username"]),
  identifier: z.string().min(1).max(320),
  password: z.string().min(1).max(4096),
  notes: z.string().max(10000).nullable(),
  // Optional so rows written before this flag existed still parse.
  hideIcon: z.boolean().optional(),
});

type EntryInput = z.infer<typeof entryInputSchema>;
type EntryPayload = z.infer<typeof entryPayloadSchema>;

function getPinKdfParams(config: ConfigRow): KdfParams {
  return {
    N: config.pin_kdf_n,
    r: config.pin_kdf_r,
    p: config.pin_kdf_p,
    keylen: config.pin_kdf_keylen,
    maxmem: config.pin_kdf_maxmem,
  };
}

function getMpKdfParams(config: ConfigRow): KdfParams {
  return {
    N: config.mp_kdf_n,
    r: config.mp_kdf_r,
    p: config.mp_kdf_p,
    keylen: config.mp_kdf_keylen,
    maxmem: config.mp_kdf_maxmem,
  };
}

function firstZodError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Invalid input";
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function parsePin(pin: string): { pin: string } | { error: string } {
  const parsed = pinSchema.safeParse(pin);
  if (!parsed.success) return { error: firstZodError(parsed.error) };
  return { pin: parsed.data };
}

function makePayload(input: EntryInput): EntryPayload {
  return {
    v: ENTRY_PAYLOAD_VERSION,
    serviceName: input.serviceName,
    serviceUrl: input.serviceUrl ?? null,
    authType: input.authType,
    identifier: input.identifier,
    password: input.password,
    notes: input.notes ?? null,
    hideIcon: input.hideIcon ?? false,
  };
}

// Strength scoring is deliberately not done here: listEntries decrypts every
// row and would pay for a score it throws away. Only getEntryDetail needs it.
function decryptEntry(row: EntryRow, key: Buffer): Omit<VaultEntryDetail, "strength"> {
  const plaintext = decrypt(row.payload_ciphertext, row.payload_iv, key);
  const parsed = entryPayloadSchema.parse(JSON.parse(plaintext));
  return {
    id: row.id,
    serviceName: parsed.serviceName,
    serviceUrl: parsed.serviceUrl ?? null,
    authType: parsed.authType,
    identifier: parsed.identifier,
    password: parsed.password,
    notes: parsed.notes ?? null,
    hideIcon: parsed.hideIcon ?? false,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toSummary(entry: Omit<VaultEntryDetail, "strength">): VaultEntrySummary {
  return {
    id: entry.id,
    serviceName: entry.serviceName,
    serviceUrl: entry.serviceUrl,
    authType: entry.authType,
    identifier: entry.identifier,
    hideIcon: entry.hideIcon,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
  };
}

const masterPasswordSchema = z
  .string()
  .min(8, "Master password must be at least 8 characters")
  .max(256, "Master password is too long");

// Atomic increment: the attempt count must come from the database, not from a
// config snapshot captured before the scrypt await. Otherwise concurrent
// attempts all read the same stale count, write the same value, and the lockout
// never triggers — a parallel brute-force bypass.
function registerFailedAttempt(): { lockedUntil: number | null; attempts: number } {
  const { failed_attempts: attempts } = db
    .prepare(
      "UPDATE vault_config SET failed_attempts = failed_attempts + 1 WHERE id = 1 RETURNING failed_attempts",
    )
    .get() as { failed_attempts: number };
  const lockedUntil = computeLockout(attempts);
  db.prepare("UPDATE vault_config SET locked_until = ? WHERE id = 1").run(
    lockedUntil,
  );
  return { lockedUntil, attempts };
}

function clearFailedAttempts(): void {
  db.prepare(
    "UPDATE vault_config SET failed_attempts = 0, locked_until = NULL WHERE id = 1",
  ).run();
}

export async function unlockWithMasterPassword(
  masterPassword: string,
): Promise<{ error?: string; lockedUntil?: number; failedAttempts?: number }> {
  const config = getConfig();
  if (!config) return { error: "Vault not initialized" };

  if (config.locked_until && config.locked_until > Date.now()) {
    return {
      error: "Vault is temporarily locked",
      lockedUntil: config.locked_until,
      failedAttempts: config.failed_attempts,
    };
  }

  const parsedMp = masterPasswordSchema.safeParse(masterPassword);
  if (!parsedMp.success) return { error: firstZodError(parsedMp.error) };

  const mpKdfParams = getMpKdfParams(config);
  const kek = await deriveKEK(parsedMp.data, config.kek_salt, mpKdfParams);

  // Only the unwrap may fail on a wrong password — keep everything else out of
  // the try, or it swallows the NEXT_REDIRECT thrown by redirect().
  let masterKey: Buffer;
  try {
    masterKey = unwrapMasterKey(
      config.wrapped_master_key,
      config.wrapped_master_key_iv,
      kek,
    );
  } catch {
    const { lockedUntil, attempts } = registerFailedAttempt();
    return {
      error: "Incorrect master password",
      lockedUntil: lockedUntil ?? undefined,
      failedAttempts: attempts,
    };
  }

  clearFailedAttempts();
  cacheVaultKey(masterKey);
  await createSession();
  redirect("/vault");
}

export async function unlockWithPin(
  pin: string,
): Promise<{ error?: string; lockedUntil?: number; failedAttempts?: number }> {
  const config = getConfig();
  if (!config) return { error: "Vault not initialized" };

  if (isCold()) return { error: "Master password required" };

  if (config.locked_until && config.locked_until > Date.now()) {
    return {
      error: "Vault is temporarily locked",
      lockedUntil: config.locked_until,
      failedAttempts: config.failed_attempts,
    };
  }

  const parsedPin = parsePin(pin);
  if ("error" in parsedPin) {
    return { error: parsedPin.error, failedAttempts: config.failed_attempts };
  }

  const pinKdfParams = getPinKdfParams(config);
  const ok = await verifyPin(
    parsedPin.pin,
    config.pin_salt,
    config.pin_hash,
    pinKdfParams,
  );
  if (!ok) {
    const { lockedUntil, attempts } = registerFailedAttempt();
    return {
      error: "Incorrect PIN",
      lockedUntil: lockedUntil ?? undefined,
      failedAttempts: attempts,
    };
  }

  clearFailedAttempts();
  await createSession();
  redirect("/vault");
}

export async function lockVault(): Promise<void> {
  await destroySession();
  redirect("/unlock");
}

export async function fullLogout(): Promise<void> {
  await sessionFullLogout();
  redirect("/unlock");
}

export async function updateVaultPreferences(
  input: Partial<VaultPreferences>,
): Promise<{ error?: string }> {
  const key = await getSessionKey();
  if (!key) return { error: "Vault is locked" };
  await extendSession();

  const parsed = vaultPreferencesSchema.safeParse(input);
  if (!parsed.success) return { error: firstZodError(parsed.error) };
  if (
    !parsed.data.logoIcon &&
    !parsed.data.vaultName &&
    !parsed.data.themePreset
  ) {
    return { error: "Nothing to update" };
  }

  const config = getConfig();
  if (!config) return { error: "Vault not initialized" };

  db.prepare(
    "UPDATE vault_config SET logo_icon = ?, vault_name = ?, theme_preset = ? WHERE id = 1",
  ).run(
    parsed.data.logoIcon ??
      logoIconSchema.catch(DEFAULT_LOGO_ICON).parse(config.logo_icon),
    parsed.data.vaultName ??
      vaultNameSchema.catch(DEFAULT_VAULT_NAME).parse(config.vault_name),
    parsed.data.themePreset ??
      themePresetSchema.catch(DEFAULT_THEME_PRESET).parse(config.theme_preset),
  );

  revalidatePath("/vault");
  return {};
}

export async function listEntries(): Promise<{
  entries: VaultEntrySummary[];
  corrupted: number;
}> {
  const key = await getSessionKey();
  if (!key) return { entries: [], corrupted: 0 };
  await extendSession();

  // No ORDER BY: service names live inside the ciphertext, so the sort can only
  // happen after decryption anyway.
  const rows = db
    .prepare(
      `SELECT id, payload_ciphertext, payload_iv, created_at, updated_at
       FROM entries`,
    )
    .all() as EntryRow[];

  // A single unreadable row (corrupt, foreign vault, bad JSON) must not take
  // the whole vault down — skip it and report the count instead.
  const decrypted = rows.flatMap((row) => {
    try {
      return [decryptEntry(row, key)];
    } catch {
      return [];
    }
  });

  return {
    entries: decrypted
      .sort((a, b) =>
        a.serviceName.localeCompare(b.serviceName, undefined, {
          sensitivity: "base",
        }),
      )
      .map(toSummary),
    corrupted: rows.length - decrypted.length,
  };
}

export async function getEntryDetail(
  id: number,
): Promise<{ error?: string; entry?: VaultEntryDetail }> {
  const key = await getSessionKey();
  if (!key) return { error: "Vault is locked" };
  await extendSession();

  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { error: "Invalid entry id" };

  const row = db
    .prepare(
      `SELECT id, payload_ciphertext, payload_iv, created_at, updated_at
       FROM entries WHERE id = ?`,
    )
    .get(parsedId.data) as EntryRow | undefined;

  if (!row) return { error: "Entry not found" };
  try {
    const entry = decryptEntry(row, key);
    return { entry: { ...entry, strength: evaluatePassword(entry.password) } };
  } catch {
    return { error: "Entry could not be decrypted" };
  }
}

export async function createEntry(input: {
  serviceName: string;
  serviceUrl?: string;
  authType: AuthType;
  identifier: string;
  password: string;
  notes?: string;
  hideIcon?: boolean;
}): Promise<{ error?: string }> {
  const key = await getSessionKey();
  if (!key) return { error: "Vault is locked" };
  await extendSession();

  const parsed = entryInputSchema.safeParse(input);
  if (!parsed.success) return { error: firstZodError(parsed.error) };

  const now = Date.now();
  const payload = encrypt(JSON.stringify(makePayload(parsed.data)), key);

  db.prepare(
    `INSERT INTO entries (payload_ciphertext, payload_iv, created_at, updated_at)
     VALUES (?, ?, ?, ?)`,
  ).run(payload.ciphertext, payload.iv, now, now);

  revalidatePath("/vault");
  return {};
}

export async function updateEntry(
  id: number,
  input: {
    serviceName: string;
    serviceUrl?: string;
    authType: AuthType;
    identifier: string;
    password: string;
    notes?: string;
    hideIcon?: boolean;
  },
): Promise<{ error?: string }> {
  const key = await getSessionKey();
  if (!key) return { error: "Vault is locked" };
  await extendSession();

  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { error: "Invalid entry id" };

  const parsed = entryInputSchema.safeParse(input);
  if (!parsed.success) return { error: firstZodError(parsed.error) };

  const payload = encrypt(JSON.stringify(makePayload(parsed.data)), key);
  const result = db
    .prepare(
      `UPDATE entries
       SET payload_ciphertext = ?, payload_iv = ?, updated_at = ?
       WHERE id = ?`,
    )
    .run(payload.ciphertext, payload.iv, Date.now(), parsedId.data);

  if (result.changes === 0) return { error: "Entry not found" };

  revalidatePath("/vault");
  return {};
}

export async function deleteEntry(id: number): Promise<{ error?: string }> {
  const key = await getSessionKey();
  if (!key) return { error: "Vault is locked" };
  await extendSession();

  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { error: "Invalid entry id" };

  const result = db
    .prepare("DELETE FROM entries WHERE id = ?")
    .run(parsedId.data);

  if (result.changes === 0) return { error: "Entry not found" };

  revalidatePath("/vault");
  return {};
}
