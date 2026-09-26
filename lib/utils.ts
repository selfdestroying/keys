import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Parse user input that may omit the scheme: "youtube.com" → https://youtube.com. */
export function parseUrl(input: string): URL | null {
  const trimmed = input.trim()
  if (!trimmed) return null
  try {
    return new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
  } catch {
    return null
  }
}

/** Hostname for a URL, tolerating a missing scheme. "" when unparseable. */
export function getHostname(input: string): string {
  return parseUrl(input)?.hostname ?? ""
}

/**
 * Derive a display name from a URL's domain: "mail.google.com" → "Google".
 * Parses the raw string (not via URL) so IDN hostnames like "привет.рф" stay
 * readable instead of becoming punycode ("xn--...").
 */
export function serviceNameFromUrl(input: string): string {
  const host = input
    .trim()
    .replace(/^https?:\/\//i, "")
    .split(/[/?#]/)[0] // drop any path/query/hash
    .split(":")[0] // drop port
    .replace(/^www\./i, "")
  if (!host || /\s/.test(host)) return ""
  // ponytail: naive — takes the second-to-last label, so multi-part TLDs
  // (example.co.uk → "Co") are wrong. Swap in a public-suffix list if it matters.
  const label = host.split(".").at(-2) ?? host
  return label.charAt(0).toUpperCase() + label.slice(1)
}
