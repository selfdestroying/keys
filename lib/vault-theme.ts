import type { VaultThemePreset } from "./types"

// Colour tokens for every preset live in styles/globals.css under
// html[data-vault-theme="..."]. Only what CSS cannot reach is duplicated here:
// themeColor feeds the <meta name="theme-color"> tag, preview feeds the picker
// swatches. Adding a preset means touching both this file and globals.css.

export const DEFAULT_THEME_PRESET: VaultThemePreset = "default"
export const VAULT_THEME_PRESET_VALUES = [
  "default",
  "emerald",
  "amber",
  "rose",
  "slate",
] as const satisfies VaultThemePreset[]

type ThemePresetDefinition = {
  value: VaultThemePreset
  label: string
  preview: [string, string, string]
  themeColor: { light: string; dark: string }
}

const VAULT_THEME_PRESETS: Record<VaultThemePreset, ThemePresetDefinition> = {
  default: {
    value: "default",
    label: "Default",
    preview: ["#6d28d9", "#ede9fe", "#ffffff"],
    themeColor: { light: "#ffffff", dark: "#1f1f23" },
  },
  emerald: {
    value: "emerald",
    label: "Emerald",
    preview: ["#059669", "#d1fae5", "#f7fefb"],
    themeColor: { light: "#f7fefb", dark: "#0b1815" },
  },
  amber: {
    value: "amber",
    label: "Amber",
    preview: ["#d97706", "#fde68a", "#fffaf0"],
    themeColor: { light: "#fffaf0", dark: "#1c1304" },
  },
  rose: {
    value: "rose",
    label: "Rose",
    preview: ["#e11d48", "#fecdd3", "#fff5f7"],
    themeColor: { light: "#fff5f7", dark: "#201017" },
  },
  slate: {
    value: "slate",
    label: "Slate",
    preview: ["#334155", "#cbd5e1", "#f8fafc"],
    themeColor: { light: "#f8fafc", dark: "#0f172a" },
  },
}

export const VAULT_THEME_OPTIONS = VAULT_THEME_PRESET_VALUES.map((value) => ({
  value,
  label: VAULT_THEME_PRESETS[value].label,
  preview: VAULT_THEME_PRESETS[value].preview,
}))

export function getVaultThemePreset(preset: VaultThemePreset) {
  return VAULT_THEME_PRESETS[preset] ?? VAULT_THEME_PRESETS[DEFAULT_THEME_PRESET]
}

export function applyVaultThemePreset(preset: VaultThemePreset) {
  if (typeof document === "undefined") return
  document.documentElement.dataset.vaultTheme = preset
}
