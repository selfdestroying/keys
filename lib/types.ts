export type AuthType = "email" | "username"

export type VaultEntrySummary = {
  id: number
  serviceName: string
  serviceUrl: string | null
  authType: AuthType
  identifier: string
  createdAt: number
  updatedAt: number
}

export type VaultEntryDetail = VaultEntrySummary & {
  password: string
  notes: string | null
}

export type VaultEntry = VaultEntryDetail

export type VaultStatus =
  | { state: "uninitialized" }
  | { state: "locked"; lockedUntil: number | null; failedAttempts: number }
  | { state: "unlocked" }
