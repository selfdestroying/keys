import { randomBytes, scryptSync, createCipheriv, createDecipheriv, timingSafeEqual } from "node:crypto"

export type KdfParams = {
  N: number
  r: number
  p: number
  keylen: number
  maxmem: number
}

export const DEFAULT_KDF_PARAMS: KdfParams = {
  N: 32768,
  r: 8,
  p: 1,
  keylen: 32,
  maxmem: 64 * 1024 * 1024,
}

export function generateSalt(bytes = 16): string {
  return randomBytes(bytes).toString("hex")
}

function deriveScryptSecret(secret: string, salt: string, params: KdfParams): Buffer {
  return scryptSync(secret, salt, params.keylen, {
    N: params.N,
    r: params.r,
    p: params.p,
    maxmem: params.maxmem,
  })
}

/**
 * Hash a PIN using scrypt for storage.
 */
export function hashPin(pin: string, salt: string, params = DEFAULT_KDF_PARAMS): string {
  return deriveScryptSecret(pin, "pin:" + salt, params).toString("hex")
}

/**
 * Constant-time comparison of two hex strings.
 */
export function verifyPin(
  pin: string,
  salt: string,
  expectedHash: string,
  params = DEFAULT_KDF_PARAMS,
): boolean {
  const computed = hashPin(pin, salt, params)
  const a = Buffer.from(computed, "hex")
  const b = Buffer.from(expectedHash, "hex")
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

/**
 * Derive the AES-256 encryption key from the PIN using a separate salt.
 * This key is NEVER stored; only held in the server-side session cache.
 */
export function deriveEncryptionKey(
  pin: string,
  keySalt: string,
  params = DEFAULT_KDF_PARAMS,
): Buffer {
  return deriveScryptSecret(pin, "vault:" + keySalt, params)
}

/**
 * Encrypt a UTF-8 string with AES-256-GCM. Returns { ciphertext, iv } hex-encoded.
 * The auth tag is appended to the ciphertext.
 */
export function encrypt(plaintext: string, key: Buffer): { ciphertext: string; iv: string } {
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", key, iv)
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()])
  const tag = cipher.getAuthTag()
  return {
    ciphertext: Buffer.concat([encrypted, tag]).toString("hex"),
    iv: iv.toString("hex"),
  }
}

export function decrypt(ciphertextHex: string, ivHex: string, key: Buffer): string {
  const data = Buffer.from(ciphertextHex, "hex")
  const iv = Buffer.from(ivHex, "hex")
  const tag = data.subarray(data.length - 16)
  const encrypted = data.subarray(0, data.length - 16)
  const decipher = createDecipheriv("aes-256-gcm", key, iv)
  decipher.setAuthTag(tag)
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()])
  return decrypted.toString("utf8")
}

/**
 * Generate a cryptographically random password.
 */
export function generatePassword(opts: {
  length: number
  upper: boolean
  lower: boolean
  numbers: boolean
  symbols: boolean
  excludeAmbiguous: boolean
}): string {
  let pool = ""
  if (opts.upper) pool += "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
  if (opts.lower) pool += "abcdefghijklmnopqrstuvwxyz"
  if (opts.numbers) pool += "0123456789"
  if (opts.symbols) pool += "!@#$%^&*()-_=+[]{};:,.<>?/~"
  if (opts.excludeAmbiguous) {
    pool = pool.replace(/[0O1lI|`]/g, "")
  }
  if (pool.length === 0) pool = "abcdefghijklmnopqrstuvwxyz"

  const bytes = randomBytes(opts.length * 2)
  let out = ""
  for (let i = 0; i < opts.length; i++) {
    const idx = bytes.readUInt16BE(i * 2) % pool.length
    out += pool[idx]
  }
  return out
}
