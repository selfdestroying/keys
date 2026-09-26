import { PasswordStrengthResult } from "./password-strength";

export type AuthType = "email" | "username";
export type VaultLogoIcon =
  | "shield-check"
  | "shield"
  | "lock-keyhole"
  | "key-round"
  | "fingerprint"
  | "badge-check";
export type VaultThemePreset =
  | "default"
  | "emerald"
  | "amber"
  | "rose"
  | "slate";

export type VaultEntrySummary = {
  id: number;
  serviceName: string;
  serviceUrl: string | null;
  authType: AuthType;
  identifier: string;
  hideIcon: boolean;
  createdAt: number;
  updatedAt: number;
};

export type VaultEntryDetail = VaultEntrySummary & {
  password: string;
  notes: string | null;
  strength: PasswordStrengthResult;
};

export type VaultPreferences = {
  logoIcon: VaultLogoIcon;
  vaultName: string;
  themePreset: VaultThemePreset;
};

export type VaultStatus =
  | { state: "uninitialized" }
  | { state: "cold" }
  | { state: "warm"; lockedUntil: number | null; failedAttempts: number }
  | { state: "unlocked" };
