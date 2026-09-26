import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  scrypt,
  timingSafeEqual,
  type BinaryLike,
  type ScryptOptions,
} from "node:crypto";
import { promisify } from "node:util";

// Async scrypt runs on the libuv threadpool; scryptSync would block the event
// loop for the whole derivation (~0.5s per master-password attempt).
const scryptAsync = promisify<BinaryLike, BinaryLike, number, ScryptOptions, Buffer>(
  scrypt,
);

export type KdfParams = {
  N: number;
  r: number;
  p: number;
  keylen: number;
  maxmem: number;
};

export const MASTER_PASSWORD_KDF_PARAMS: KdfParams = {
  N: 131072,
  r: 8,
  p: 2,
  keylen: 32,
  maxmem: 256 * 1024 * 1024,
};

export const PIN_KDF_PARAMS: KdfParams = {
  N: 32768,
  r: 8,
  p: 1,
  keylen: 32,
  maxmem: 64 * 1024 * 1024,
};

export function generateSalt(bytes = 16): string {
  return randomBytes(bytes).toString("hex");
}

function deriveScryptSecret(
  secret: string,
  salt: string,
  params: KdfParams,
): Promise<Buffer> {
  return scryptAsync(secret, salt, params.keylen, {
    N: params.N,
    r: params.r,
    p: params.p,
    maxmem: params.maxmem,
  });
}

/**
 * Hash a PIN using scrypt for storage.
 */
export async function hashPin(
  pin: string,
  salt: string,
  params: KdfParams,
): Promise<string> {
  return (await deriveScryptSecret(pin, "pin:" + salt, params)).toString("hex");
}

/**
 * Constant-time comparison of two hex strings.
 */
export async function verifyPin(
  pin: string,
  salt: string,
  expectedHash: string,
  params: KdfParams,
): Promise<boolean> {
  const computed = await hashPin(pin, salt, params);
  const a = Buffer.from(computed, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Generate a random 256-bit master key.
 * This key is created once during setup and wrapped with the KEK.
 */
export function generateMasterKey(): Buffer {
  return randomBytes(32);
}

/**
 * Derive a Key Encryption Key (KEK) from the master password.
 * The KEK is used to wrap/unwrap the master key and is NEVER stored.
 */
export function deriveKEK(
  masterPassword: string,
  kekSalt: string,
  params: KdfParams,
): Promise<Buffer> {
  return deriveScryptSecret(masterPassword, "kek:" + kekSalt, params);
}

/**
 * Wrap (encrypt) the master key with the KEK using AES-256-GCM.
 */
export function wrapMasterKey(
  masterKey: Buffer,
  kek: Buffer,
): { ciphertext: string; iv: string } {
  return encrypt(masterKey.toString("hex"), kek);
}

/**
 * Unwrap (decrypt) the master key with the KEK.
 * Throws if the KEK is incorrect (GCM auth tag verification fails).
 */
export function unwrapMasterKey(
  ciphertextHex: string,
  ivHex: string,
  kek: Buffer,
): Buffer {
  const hex = decrypt(ciphertextHex, ivHex, kek);
  return Buffer.from(hex, "hex");
}

/**
 * Encrypt a UTF-8 string with AES-256-GCM. Returns { ciphertext, iv } hex-encoded.
 * The auth tag is appended to the ciphertext.
 */
export function encrypt(
  plaintext: string,
  key: Buffer,
): { ciphertext: string; iv: string } {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return {
    ciphertext: Buffer.concat([encrypted, tag]).toString("hex"),
    iv: iv.toString("hex"),
  };
}

export function decrypt(
  ciphertextHex: string,
  ivHex: string,
  key: Buffer,
): string {
  const data = Buffer.from(ciphertextHex, "hex");
  const iv = Buffer.from(ivHex, "hex");
  const tag = data.subarray(data.length - 16);
  const encrypted = data.subarray(0, data.length - 16);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}
