export type AuthType = "email" | "username"

export type VaultEntry = {
  id: number
  serviceName: string
  serviceUrl: string | null
  authType: AuthType
  identifier: string
  password: string
  notes: string | null
  createdAt: number
  updatedAt: number
}

export type VaultStatus =
  | { state: "uninitialized" }
  | { state: "locked"; lockedUntil: number | null; failedAttempts: number }
  | { state: "unlocked" }
