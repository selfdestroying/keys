import { cookies } from "next/headers"
import { randomBytes } from "node:crypto"

const COOKIE_NAME = "vault_session"
const SESSION_TTL_MS = 15 * 60 * 1000 // 15 minutes idle timeout

type Session = {
  key: Buffer
  expiresAt: number
}

declare global {
  // eslint-disable-next-line no-var
  var __vaultSessions: Map<string, Session> | undefined
}

const sessions = globalThis.__vaultSessions ?? new Map<string, Session>()
if (process.env.NODE_ENV !== "production") {
  globalThis.__vaultSessions = sessions
}

export async function createSession(key: Buffer): Promise<void> {
  const sid = randomBytes(32).toString("hex")
  sessions.set(sid, { key, expiresAt: Date.now() + SESSION_TTL_MS })
  const jar = await cookies()
  jar.set(COOKIE_NAME, sid, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  })
}

export async function getSessionKey(): Promise<Buffer | null> {
  const jar = await cookies()
  const sid = jar.get(COOKIE_NAME)?.value
  if (!sid) return null
  const session = sessions.get(sid)
  if (!session) return null
  if (session.expiresAt < Date.now()) {
    sessions.delete(sid)
    return null
  }
  // Sliding expiration
  session.expiresAt = Date.now() + SESSION_TTL_MS
  return session.key
}

export async function destroySession(): Promise<void> {
  const jar = await cookies()
  const sid = jar.get(COOKIE_NAME)?.value
  if (sid) sessions.delete(sid)
  jar.delete(COOKIE_NAME)
}

export async function isUnlocked(): Promise<boolean> {
  return (await getSessionKey()) !== null
}
