import { cookies, headers } from "next/headers";
import { randomBytes } from "node:crypto";

const COOKIE_NAME = "vault_session";
const SESSION_TTL_MS = 15 * 60 * 1000; // 15 minutes idle timeout
// Hard ceiling on how long the master key lingers in memory without activity.
// Past this the process goes cold and the master password is required again,
// so a long-idle server stops being a warm target for a memory dump.
const KEY_CACHE_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours idle

// ---------------------------------------------------------------------------
// Vault key cache — master key lives here as long as the process is alive.
// Cleared only on full logout or server restart.
//
// Kept on globalThis in every environment: Next may instantiate this module in
// more than one bundle, and a module-level variable would then diverge.
// ---------------------------------------------------------------------------

declare global {
  var __vaultKeyCache: { key: Buffer; expiresAt: number } | undefined;
  var __vaultSessions: Map<string, { expiresAt: number }> | undefined;
}

export function cacheVaultKey(key: Buffer): void {
  globalThis.__vaultKeyCache = { key, expiresAt: Date.now() + KEY_CACHE_TTL_MS };
}

function getCachedVaultKey(): Buffer | null {
  const cache = globalThis.__vaultKeyCache;
  if (!cache) return null;
  if (cache.expiresAt < Date.now()) {
    globalThis.__vaultKeyCache = undefined;
    return null;
  }
  return cache.key;
}

function bumpVaultKeyExpiry(): void {
  const cache = globalThis.__vaultKeyCache;
  if (cache) cache.expiresAt = Date.now() + KEY_CACHE_TTL_MS;
}

function clearVaultKeyCache(): void {
  globalThis.__vaultKeyCache = undefined;
}

// ---------------------------------------------------------------------------
// Active sessions — short-lived, idle-timeout gated, cookie-based.
// The session does NOT hold the key; it only proves the user authenticated.
// ---------------------------------------------------------------------------

const sessions = (globalThis.__vaultSessions ??= new Map<
  string,
  { expiresAt: number }
>());

/**
 * Secure cookies are dropped by the browser over plain http on a LAN address
 * (only localhost is exempt), so bind the flag to the actual request scheme
 * rather than to NODE_ENV.
 */
async function isHttpsRequest(): Promise<boolean> {
  const forwardedProto = (await headers()).get("x-forwarded-proto");
  return forwardedProto?.split(",")[0].trim() === "https";
}

function pruneExpiredSessions(): void {
  const now = Date.now();
  for (const [sid, session] of sessions) {
    if (session.expiresAt < now) sessions.delete(sid);
  }
}

export async function createSession(): Promise<void> {
  pruneExpiredSessions();
  const sid = randomBytes(32).toString("hex");
  sessions.set(sid, { expiresAt: Date.now() + SESSION_TTL_MS });
  const jar = await cookies();
  jar.set(COOKIE_NAME, sid, {
    httpOnly: true,
    sameSite: "strict",
    secure: await isHttpsRequest(),
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

async function readSession(): Promise<{ expiresAt: number } | null> {
  const jar = await cookies();
  const sid = jar.get(COOKIE_NAME)?.value;
  if (!sid) return null;
  const session = sessions.get(sid);
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    sessions.delete(sid);
    return null;
  }
  return session;
}

/**
 * Returns the master key if both:
 *  1. An active (non-expired) session cookie exists.
 *  2. The vault key cache holds the master key.
 *
 * Pure read — call extendSession() to renew the idle timeout, so that merely
 * polling status cannot keep a session alive forever.
 */
export async function getSessionKey(): Promise<Buffer | null> {
  const session = await readSession();
  if (!session) return null;
  return getCachedVaultKey();
}

/**
 * Renew the idle timeout. Call only for genuine user activity.
 */
export async function extendSession(): Promise<void> {
  const session = await readSession();
  if (session) {
    session.expiresAt = Date.now() + SESSION_TTL_MS;
    bumpVaultKeyExpiry();
  }
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const sid = jar.get(COOKIE_NAME)?.value;
  if (sid) sessions.delete(sid);
  jar.delete(COOKIE_NAME);
}

/**
 * Full logout — destroys the session AND clears the cached vault key.
 * After this the user must re-enter the master password (cold start).
 */
export async function fullLogout(): Promise<void> {
  await destroySession();
  clearVaultKeyCache();
}

/**
 * No vault key in memory at all — master password required.
 */
export function isCold(): boolean {
  return getCachedVaultKey() === null;
}
