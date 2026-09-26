import type { LucideIcon } from "lucide-react"
import {
  BadgeCheck,
  Fingerprint,
  KeyRound,
  LockKeyhole,
  Shield,
  ShieldCheck,
} from "lucide-react"
import { createElement, type ComponentProps, type ReactNode } from "react"
import type { VaultLogoIcon } from "./types"

export const DEFAULT_LOGO_ICON: VaultLogoIcon = "shield-check"
export const DEFAULT_VAULT_NAME = "Vault"
export const VAULT_LOGO_ICON_VALUES = [
  "shield-check",
  "shield",
  "lock-keyhole",
  "key-round",
  "fingerprint",
  "badge-check",
] as const satisfies VaultLogoIcon[]

export const VAULT_LOGO_ICON_OPTIONS: Array<{
  value: VaultLogoIcon
  label: string
  icon: LucideIcon
}> = [
  { value: "shield-check", label: "Shield Check", icon: ShieldCheck },
  { value: "shield", label: "Shield", icon: Shield },
  { value: "lock-keyhole", label: "Lock", icon: LockKeyhole },
  { value: "key-round", label: "Key", icon: KeyRound },
  { value: "fingerprint", label: "Fingerprint", icon: Fingerprint },
  { value: "badge-check", label: "Badge Check", icon: BadgeCheck },
]

export function renderVaultLogoIcon(
  icon: VaultLogoIcon,
  props?: ComponentProps<"svg">,
): ReactNode {
  const match =
    VAULT_LOGO_ICON_OPTIONS.find((option) => option.value === icon)?.icon ??
    ShieldCheck
  return createElement(match, props)
}
