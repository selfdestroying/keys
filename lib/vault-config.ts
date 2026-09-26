/**
 * Vault config reads. Deliberately NOT a "use server" module: every export of
 * lib/actions.ts becomes a public HTTP endpoint, and these are called only from
 * server components — they must not be reachable from the network.
 */
import { z } from "zod";
import { db } from "./db";
import { getSessionKey, isCold } from "./session";
import type { VaultPreferences, VaultStatus } from "./types";
import {
  DEFAULT_LOGO_ICON,
  DEFAULT_VAULT_NAME,
  VAULT_LOGO_ICON_VALUES,
} from "./vault-branding";
import { DEFAULT_THEME_PRESET, VAULT_THEME_PRESET_VALUES } from "./vault-theme";

export type ConfigRow = {
  id: number;
  pin_hash: string;
  pin_salt: string;
  pin_kdf_n: number;
  pin_kdf_r: number;
  pin_kdf_p: number;
  pin_kdf_keylen: number;
  pin_kdf_maxmem: number;
  mp_kdf_n: number;
  mp_kdf_r: number;
  mp_kdf_p: number;
  mp_kdf_keylen: number;
  mp_kdf_maxmem: number;
  kek_salt: string;
  wrapped_master_key: string;
  wrapped_master_key_iv: string;
  vault_version: number;
  cipher_alg: string;
  kdf_name: string;
  failed_attempts: number;
  locked_until: number | null;
  logo_icon: string;
  vault_name: string;
  theme_preset: string;
  created_at: number;
};

export const logoIconSchema = z.enum(VAULT_LOGO_ICON_VALUES);
export const themePresetSchema = z.enum(VAULT_THEME_PRESET_VALUES);
export const vaultNameSchema = z
  .string()
  .trim()
  .min(1, "Vault name is required")
  .max(40, "Vault name is too long");

export function getConfig(): ConfigRow | undefined {
  return db.prepare("SELECT * FROM vault_config WHERE id = 1").get() as
    | ConfigRow
    | undefined;
}

export async function getStatus(): Promise<VaultStatus> {
  const config = getConfig();
  if (!config) return { state: "uninitialized" };
  const key = await getSessionKey();
  if (key) return { state: "unlocked" };
  if (isCold()) return { state: "cold" };
  return {
    state: "warm",
    lockedUntil: config.locked_until,
    failedAttempts: config.failed_attempts,
  };
}

export function getVaultPreferences(): VaultPreferences {
  const config = getConfig();
  return {
    logoIcon: logoIconSchema.catch(DEFAULT_LOGO_ICON).parse(config?.logo_icon),
    vaultName: vaultNameSchema
      .catch(DEFAULT_VAULT_NAME)
      .parse(config?.vault_name),
    themePreset: themePresetSchema
      .catch(DEFAULT_THEME_PRESET)
      .parse(config?.theme_preset),
  };
}
