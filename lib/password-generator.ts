type PasswordGeneratorOptions = {
  length: number
  upper: boolean
  lower: boolean
  numbers: boolean
  symbols: boolean
  excludeAmbiguous: boolean
}

const AMBIGUOUS_CHARS = /[0O1lI|`]/g

const CHAR_GROUPS = {
  upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  lower: "abcdefghijklmnopqrstuvwxyz",
  numbers: "0123456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.<>?/~",
} as const

const UINT32_RANGE = 0x1_0000_0000

/**
 * Uniform random int in [0, maxExclusive). Rejects the tail of the uint32 range
 * that would otherwise bias the modulo.
 */
function randomInt(maxExclusive: number): number {
  const limit = UINT32_RANGE - (UINT32_RANGE % maxExclusive)
  const buf = new Uint32Array(1)
  for (;;) {
    crypto.getRandomValues(buf)
    if (buf[0] < limit) return buf[0] % maxExclusive
  }
}

function sanitizeGroup(chars: string, excludeAmbiguous: boolean): string {
  return excludeAmbiguous ? chars.replace(AMBIGUOUS_CHARS, "") : chars
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function pick(chars: string): string {
  return chars[randomInt(chars.length)]
}

export function generatePassword(opts: PasswordGeneratorOptions): string {
  const groups = [
    opts.upper ? sanitizeGroup(CHAR_GROUPS.upper, opts.excludeAmbiguous) : "",
    opts.lower ? sanitizeGroup(CHAR_GROUPS.lower, opts.excludeAmbiguous) : "",
    opts.numbers ? sanitizeGroup(CHAR_GROUPS.numbers, opts.excludeAmbiguous) : "",
    opts.symbols ? sanitizeGroup(CHAR_GROUPS.symbols, opts.excludeAmbiguous) : "",
  ].filter(Boolean)

  const activeGroups = groups.length > 0 ? groups : [CHAR_GROUPS.lower]
  const length = Math.max(opts.length, activeGroups.length)
  const requiredChars = activeGroups.map((group) => pick(group))
  const pool = activeGroups.join("")
  const remaining = Array.from({ length: length - requiredChars.length }, () =>
    pick(pool),
  )

  return shuffle([...requiredChars, ...remaining]).join("")
}
