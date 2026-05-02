"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"
import { db } from "./db"
import {
  DEFAULT_KDF_PARAMS,
  decrypt,
  deriveEncryptionKey,
  encrypt,
  generatePassword as genPassword,
  generateSalt,
  hashPin,
  verifyPin,
  type KdfParams,
} from "./crypto"
import { createSession, destroySession, getSessionKey } from "./session"
import type { AuthType, VaultEntryDetail, VaultEntrySummary, VaultStatus } from "./types"
import { evaluatePassword } from "./password-strength"

const ENTRY_PAYLOAD_VERSION = 1
const CIPHER_ALG = "AES-256-GCM"
const KDF_NAME = "scrypt"

type ConfigRow = {
  id: number
  pin_hash: string
  pin_salt: string
  key_salt: string
  kdf_n: number
  kdf_r: number
  kdf_p: number
  kdf_keylen: number
  kdf_maxmem: number
  vault_version: number
  cipher_alg: string
  kdf_name: string
  failed_attempts: number
  locked_until: number | null
  created_at: number
}

type EntryRow = {
  id: number
  payload_ciphertext: string
  payload_iv: string
  created_at: number
  updated_at: number
}

const pinSchema = z
  .string()
  .regex(/^\d{6,12}$/, "PIN must be 6 to 12 digits")

const httpUrlSchema = z
  .string()
  .trim()
  .max(2048, "Website URL is too long")
  .optional()
  .transform((value) => (value ? value : undefined))
  .refine((value) => !value || isHttpUrl(value), "Website must start with http:// or https://")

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
      const trimmed = value?.trim()
      return trimmed ? trimmed : undefined
    }),
})

const idSchema = z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER)

const passwordGeneratorSchema = z.object({
  length: z.coerce
    .number()
    .int()
    .transform((value) => Math.min(64, Math.max(8, value))),
  upper: z.boolean(),
  lower: z.boolean(),
  numbers: z.boolean(),
  symbols: z.boolean(),
  excludeAmbiguous: z.boolean(),
})

const entryPayloadSchema = z.object({
  v: z.literal(ENTRY_PAYLOAD_VERSION),
  serviceName: z.string().min(1).max(120),
  serviceUrl: z.string().max(2048).nullable(),
  authType: z.enum(["email", "username"]),
  identifier: z.string().min(1).max(320),
  password: z.string().min(1).max(4096),
  notes: z.string().max(10000).nullable(),
})

type EntryInput = z.infer<typeof entryInputSchema>
type EntryPayload = z.infer<typeof entryPayloadSchema>

function getConfig(): ConfigRow | undefined {
  return db.prepare("SELECT * FROM vault_config WHERE id = 1").get() as ConfigRow | undefined
}

function getKdfParams(config: ConfigRow): KdfParams {
  return {
    N: config.kdf_n,
    r: config.kdf_r,
    p: config.kdf_p,
    keylen: config.kdf_keylen,
    maxmem: config.kdf_maxmem,
  }
}

function firstZodError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Invalid input"
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === "http:" || url.protocol === "https:"
  } catch {
    return false
  }
}

function parsePin(pin: string): { pin: string } | { error: string } {
  const parsed = pinSchema.safeParse(pin)
  if (!parsed.success) return { error: firstZodError(parsed.error) }
  return { pin: parsed.data }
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
  }
}

function decryptEntry(row: EntryRow, key: Buffer): VaultEntryDetail {
  const plaintext = decrypt(row.payload_ciphertext, row.payload_iv, key)
  const parsed = entryPayloadSchema.parse(JSON.parse(plaintext))
  const strength = evaluatePassword(parsed.password)
  return {
    id: row.id,
    serviceName: parsed.serviceName,
    serviceUrl: parsed.serviceUrl ?? null,
    authType: parsed.authType,
    identifier: parsed.identifier,
    password: parsed.password,
    notes: parsed.notes ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    strength
  }
}

function toSummary(entry: VaultEntryDetail): VaultEntrySummary {
  return {
    id: entry.id,
    serviceName: entry.serviceName,
    serviceUrl: entry.serviceUrl,
    authType: entry.authType,
    identifier: entry.identifier,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
  }
}

export async function getStatus(): Promise<VaultStatus> {
  const config = getConfig()
  if (!config) return { state: "uninitialized" }
  const key = await getSessionKey()
  if (key) return { state: "unlocked" }
  return {
    state: "locked",
    lockedUntil: config.locked_until,
    failedAttempts: config.failed_attempts,
  }
}

export async function setupPin(pin: string, confirmPin: string): Promise<{ error?: string }> {
  const existing = getConfig()
  if (existing) return { error: "Vault is already initialized" }

  const parsedPin = parsePin(pin)
  if ("error" in parsedPin) return { error: parsedPin.error }
  if (pin !== confirmPin) return { error: "PINs do not match" }

  const pinSalt = generateSalt()
  const keySalt = generateSalt()
  const pinHash = hashPin(parsedPin.pin, pinSalt, DEFAULT_KDF_PARAMS)

  db.prepare(
    `INSERT INTO vault_config (
       id, pin_hash, pin_salt, key_salt,
       kdf_n, kdf_r, kdf_p, kdf_keylen, kdf_maxmem,
       vault_version, cipher_alg, kdf_name,
       failed_attempts, locked_until, created_at
     )
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?)`,
  ).run(
    pinHash,
    pinSalt,
    keySalt,
    DEFAULT_KDF_PARAMS.N,
    DEFAULT_KDF_PARAMS.r,
    DEFAULT_KDF_PARAMS.p,
    DEFAULT_KDF_PARAMS.keylen,
    DEFAULT_KDF_PARAMS.maxmem,
    ENTRY_PAYLOAD_VERSION,
    CIPHER_ALG,
    KDF_NAME,
    Date.now(),
  )

  const key = deriveEncryptionKey(parsedPin.pin, keySalt, DEFAULT_KDF_PARAMS)
  await createSession(key)
  redirect("/vault")
}

/**
 * Progressive lockout thresholds.
 * 3 wrong  -> 30s
 * 5 wrong  -> 5 min
 * 7 wrong  -> 15 min
 * 10 wrong -> 1 hr
 */
function computeLockout(attempts: number): number | null {
  if (attempts >= 10) return Date.now() + 60 * 60 * 1000
  if (attempts >= 7) return Date.now() + 15 * 60 * 1000
  if (attempts >= 5) return Date.now() + 5 * 60 * 1000
  if (attempts >= 3) return Date.now() + 30 * 1000
  return null
}

export async function unlockVault(
  pin: string,
): Promise<{ error?: string; lockedUntil?: number; failedAttempts?: number }> {
  const config = getConfig()
  if (!config) return { error: "Vault not initialized" }

  if (config.locked_until && config.locked_until > Date.now()) {
    return {
      error: "Vault is temporarily locked",
      lockedUntil: config.locked_until,
      failedAttempts: config.failed_attempts,
    }
  }

  const parsedPin = parsePin(pin)
  if ("error" in parsedPin) {
    return { error: parsedPin.error, failedAttempts: config.failed_attempts }
  }

  const kdfParams = getKdfParams(config)
  const ok = verifyPin(parsedPin.pin, config.pin_salt, config.pin_hash, kdfParams)
  if (!ok) {
    const attempts = config.failed_attempts + 1
    const lockedUntil = computeLockout(attempts)
    db.prepare("UPDATE vault_config SET failed_attempts = ?, locked_until = ? WHERE id = 1").run(
      attempts,
      lockedUntil,
    )
    return {
      error: "Incorrect PIN",
      lockedUntil: lockedUntil ?? undefined,
      failedAttempts: attempts,
    }
  }

  db.prepare("UPDATE vault_config SET failed_attempts = 0, locked_until = NULL WHERE id = 1").run()
  const key = deriveEncryptionKey(parsedPin.pin, config.key_salt, kdfParams)
  await createSession(key)
  redirect("/vault")
}

export async function lockVault(): Promise<void> {
  await destroySession()
  redirect("/unlock")
}

export async function listEntries(): Promise<VaultEntrySummary[]> {
  const key = await getSessionKey()
  if (!key) return []

  const rows = db
    .prepare(
      `SELECT id, payload_ciphertext, payload_iv, created_at, updated_at
       FROM entries ORDER BY updated_at DESC`,
    )
    .all() as EntryRow[]

  return rows
    .map((row) => decryptEntry(row, key))
    .sort((a, b) => a.serviceName.localeCompare(b.serviceName, undefined, { sensitivity: "base" }))
    .map(toSummary)
}

export async function getEntryDetail(
  id: number,
): Promise<{ error?: string; entry?: VaultEntryDetail }> {
  const key = await getSessionKey()
  if (!key) return { error: "Vault is locked" }

  const parsedId = idSchema.safeParse(id)
  if (!parsedId.success) return { error: "Invalid entry id" }

  const row = db
    .prepare(
      `SELECT id, payload_ciphertext, payload_iv, created_at, updated_at
       FROM entries WHERE id = ?`,
    )
    .get(parsedId.data) as EntryRow | undefined

  if (!row) return { error: "Entry not found" }
  return { entry: decryptEntry(row, key) }
}

export async function createEntry(input: {
  serviceName: string
  serviceUrl?: string
  authType: AuthType
  identifier: string
  password: string
  notes?: string
}): Promise<{ error?: string }> {
  const key = await getSessionKey()
  if (!key) return { error: "Vault is locked" }

  const parsed = entryInputSchema.safeParse(input)
  if (!parsed.success) return { error: firstZodError(parsed.error) }

  const now = Date.now()
  const payload = encrypt(JSON.stringify(makePayload(parsed.data)), key)

  db.prepare(
    `INSERT INTO entries (payload_ciphertext, payload_iv, created_at, updated_at)
     VALUES (?, ?, ?, ?)`,
  ).run(payload.ciphertext, payload.iv, now, now)

  revalidatePath("/vault")
  return {}
}

export async function updateEntry(
  id: number,
  input: {
    serviceName: string
    serviceUrl?: string
    authType: AuthType
    identifier: string
    password: string
    notes?: string
  },
): Promise<{ error?: string }> {
  const key = await getSessionKey()
  if (!key) return { error: "Vault is locked" }

  const parsedId = idSchema.safeParse(id)
  if (!parsedId.success) return { error: "Invalid entry id" }

  const parsed = entryInputSchema.safeParse(input)
  if (!parsed.success) return { error: firstZodError(parsed.error) }

  const payload = encrypt(JSON.stringify(makePayload(parsed.data)), key)
  const result = db
    .prepare(
      `UPDATE entries
       SET payload_ciphertext = ?, payload_iv = ?, updated_at = ?
       WHERE id = ?`,
    )
    .run(payload.ciphertext, payload.iv, Date.now(), parsedId.data)

  if (result.changes === 0) return { error: "Entry not found" }

  revalidatePath("/vault")
  return {}
}

export async function deleteEntry(id: number): Promise<{ error?: string }> {
  const key = await getSessionKey()
  if (!key) return { error: "Vault is locked" }

  const parsedId = idSchema.safeParse(id)
  if (!parsedId.success) return { error: "Invalid entry id" }

  db.prepare("DELETE FROM entries WHERE id = ?").run(parsedId.data)
  revalidatePath("/vault")
  return {}
}

export async function generatePasswordAction(opts: {
  length: number
  upper: boolean
  lower: boolean
  numbers: boolean
  symbols: boolean
  excludeAmbiguous: boolean
}): Promise<string> {
  const parsed = passwordGeneratorSchema.safeParse(opts)
  if (!parsed.success) {
    return genPassword({
      length: 20,
      upper: true,
      lower: true,
      numbers: true,
      symbols: true,
      excludeAmbiguous: true,
    })
  }

  return genPassword(parsed.data)
}
