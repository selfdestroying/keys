"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { db } from "./db"
import {
  decrypt,
  deriveEncryptionKey,
  encrypt,
  generatePassword as genPassword,
  generateSalt,
  hashPin,
  verifyPin,
} from "./crypto"
import { createSession, destroySession, getSessionKey } from "./session"
import type { AuthType, VaultEntry, VaultStatus } from "./types"

type ConfigRow = {
  id: number
  pin_hash: string
  pin_salt: string
  key_salt: string
  failed_attempts: number
  locked_until: number | null
  created_at: number
}

function getConfig(): ConfigRow | undefined {
  return db.prepare("SELECT * FROM vault_config WHERE id = 1").get() as ConfigRow | undefined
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

function validatePin(pin: string): string | null {
  if (!/^\d{4}$/.test(pin)) return "PIN must be exactly 4 digits"
  return null
}

export async function setupPin(pin: string, confirmPin: string): Promise<{ error?: string }> {
  const existing = getConfig()
  if (existing) return { error: "Vault is already initialized" }
  const err = validatePin(pin)
  if (err) return { error: err }
  if (pin !== confirmPin) return { error: "PINs do not match" }

  const pinSalt = generateSalt()
  const keySalt = generateSalt()
  const pinHash = hashPin(pin, pinSalt)

  db.prepare(
    `INSERT INTO vault_config (id, pin_hash, pin_salt, key_salt, failed_attempts, locked_until, created_at)
     VALUES (1, ?, ?, ?, 0, NULL, ?)`,
  ).run(pinHash, pinSalt, keySalt, Date.now())

  const key = deriveEncryptionKey(pin, keySalt)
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

export async function unlockVault(pin: string): Promise<{ error?: string; lockedUntil?: number }> {
  const config = getConfig()
  if (!config) return { error: "Vault not initialized" }

  if (config.locked_until && config.locked_until > Date.now()) {
    return { error: "Vault is temporarily locked", lockedUntil: config.locked_until }
  }

  const err = validatePin(pin)
  if (err) return { error: err }

  const ok = verifyPin(pin, config.pin_salt, config.pin_hash)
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
    }
  }

  // Success: reset attempts, create session
  db.prepare("UPDATE vault_config SET failed_attempts = 0, locked_until = NULL WHERE id = 1").run()
  const key = deriveEncryptionKey(pin, config.key_salt)
  await createSession(key)
  redirect("/vault")
}

export async function lockVault(): Promise<void> {
  await destroySession()
  redirect("/unlock")
}

export async function listEntries(): Promise<VaultEntry[]> {
  const key = await getSessionKey()
  if (!key) return []

  const rows = db
    .prepare(
      `SELECT id, service_name, service_url, auth_type, identifier,
              password_ciphertext, password_iv, notes_ciphertext, notes_iv,
              created_at, updated_at
       FROM entries ORDER BY service_name COLLATE NOCASE ASC`,
    )
    .all() as Array<{
    id: number
    service_name: string
    service_url: string | null
    auth_type: AuthType
    identifier: string
    password_ciphertext: string
    password_iv: string
    notes_ciphertext: string | null
    notes_iv: string | null
    created_at: number
    updated_at: number
  }>

  return rows.map((r) => ({
    id: r.id,
    serviceName: r.service_name,
    serviceUrl: r.service_url,
    authType: r.auth_type,
    identifier: r.identifier,
    password: decrypt(r.password_ciphertext, r.password_iv, key),
    notes: r.notes_ciphertext && r.notes_iv ? decrypt(r.notes_ciphertext, r.notes_iv, key) : null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }))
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
  if (!input.serviceName.trim()) return { error: "Service name is required" }
  if (!input.identifier.trim()) return { error: "Identifier is required" }
  if (!input.password) return { error: "Password is required" }

  const pw = encrypt(input.password, key)
  const notes = input.notes?.trim() ? encrypt(input.notes.trim(), key) : null
  const now = Date.now()

  db.prepare(
    `INSERT INTO entries
     (service_name, service_url, auth_type, identifier, password_ciphertext, password_iv,
      notes_ciphertext, notes_iv, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    input.serviceName.trim(),
    input.serviceUrl?.trim() || null,
    input.authType,
    input.identifier.trim(),
    pw.ciphertext,
    pw.iv,
    notes?.ciphertext ?? null,
    notes?.iv ?? null,
    now,
    now,
  )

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
  if (!input.serviceName.trim()) return { error: "Service name is required" }
  if (!input.identifier.trim()) return { error: "Identifier is required" }
  if (!input.password) return { error: "Password is required" }

  const pw = encrypt(input.password, key)
  const notes = input.notes?.trim() ? encrypt(input.notes.trim(), key) : null

  db.prepare(
    `UPDATE entries
     SET service_name = ?, service_url = ?, auth_type = ?, identifier = ?,
         password_ciphertext = ?, password_iv = ?,
         notes_ciphertext = ?, notes_iv = ?,
         updated_at = ?
     WHERE id = ?`,
  ).run(
    input.serviceName.trim(),
    input.serviceUrl?.trim() || null,
    input.authType,
    input.identifier.trim(),
    pw.ciphertext,
    pw.iv,
    notes?.ciphertext ?? null,
    notes?.iv ?? null,
    Date.now(),
    id,
  )

  revalidatePath("/vault")
  return {}
}

export async function deleteEntry(id: number): Promise<{ error?: string }> {
  const key = await getSessionKey()
  if (!key) return { error: "Vault is locked" }
  db.prepare("DELETE FROM entries WHERE id = ?").run(id)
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
  return genPassword(opts)
}
