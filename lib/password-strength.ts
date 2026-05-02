/**
 * Password strength scoring utilities.
 *
 * The default scorer evaluates a password across four axes:
 *   - Length
 *   - Character diversity (lower / upper / number / symbol)
 *   - Unpredictability (repeats, sequences, common patterns)
 *
 * All criteria are configurable via the `PasswordStrengthOptions` argument.
 */

export type StrengthLevel = 0 | 1 | 2 | 3 | 4

export interface PasswordCriterion {
    /** Stable key used for rendering and diffing. */
    id: string
    /** Human-readable label rendered in the checklist. */
    label: string
    /** Returns true when the password satisfies this criterion. */
    test: (password: string) => boolean
}

export interface PasswordStrengthOptions {
    /**
     * Custom criteria to display in the checklist. Each criterion contributes
     * a fixed weight to the overall score when satisfied.
     */
    criteria?: PasswordCriterion[]
    /**
     * Labels for the five strength tiers, ordered from weakest to strongest.
     */
    labels?: [string, string, string, string, string]
    /**
     * Minimum length required before the password is considered non-empty.
     * Below this length the score is clamped to "Very weak".
     */
    minLength?: number
}

export interface PasswordStrengthResult {
    /** Raw score on a 0–100 scale. */
    score: number
    /** Discrete tier 0–4 derived from the score. */
    level: StrengthLevel
    /** Human-readable label for the tier. */
    label: string
    /** Per-criterion satisfaction state (in input order). */
    checks: { id: string; label: string; passed: boolean }[]
    /** Short, actionable suggestion to improve the password. */
    suggestion: string
}

export const DEFAULT_CRITERIA: PasswordCriterion[] = [
    {
        id: 'length',
        label: 'At least 12 characters',
        test: (p) => p.length >= 12,
    },
    {
        id: 'lowercase',
        label: 'Contains a lowercase letter',
        test: (p) => /[a-z]/.test(p),
    },
    {
        id: 'uppercase',
        label: 'Contains an uppercase letter',
        test: (p) => /[A-Z]/.test(p),
    },
    {
        id: 'number',
        label: 'Contains a number',
        test: (p) => /\d/.test(p),
    },
    {
        id: 'symbol',
        label: 'Contains a symbol',
        test: (p) => /[^A-Za-z0-9]/.test(p),
    },
]

const DEFAULT_LABELS: [string, string, string, string, string] = [
    'Very weak',
    'Weak',
    'Fair',
    'Good',
    'Strong',
]

const COMMON_PATTERNS = [
    'password',
    'qwerty',
    'asdf',
    'zxcv',
    'letmein',
    'welcome',
    'admin',
    'iloveyou',
    'monkey',
    'dragon',
    '111111',
    '123123',
    'abc123',
]

/**
 * Penalty for predictable patterns: repeats, ascending/descending sequences,
 * and common dictionary words. Returns a value 0–25.
 */
function predictabilityPenalty(password: string): number {
    if (!password) return 0
    let penalty = 0
    const lower = password.toLowerCase()

    // Repeated characters (e.g. "aaaa", "1111").
    const repeats = lower.match(/(.)\1{2,}/g)
    if (repeats) {
        penalty += Math.min(10, repeats.join('').length)
    }

    // Ascending or descending alphanumeric sequences of 4+.
    for (let i = 0; i <= lower.length - 4; i++) {
        const a = lower.charCodeAt(i)
        const b = lower.charCodeAt(i + 1)
        const c = lower.charCodeAt(i + 2)
        const d = lower.charCodeAt(i + 3)
        const asc = b - a === 1 && c - b === 1 && d - c === 1
        const desc = a - b === 1 && b - c === 1 && c - d === 1
        if (asc || desc) {
            penalty += 6
            break
        }
    }

    // Common dictionary fragments.
    for (const term of COMMON_PATTERNS) {
        if (lower.includes(term)) {
            penalty += 12
            break
        }
    }

    return Math.min(25, penalty)
}

/**
 * Evaluates a password and returns its strength score, tier, criteria status,
 * and a contextual suggestion.
 */
export function evaluatePassword(
    password: string,
    options: PasswordStrengthOptions = {},
): PasswordStrengthResult {
    const criteria = options.criteria ?? DEFAULT_CRITERIA
    const labels = options.labels ?? DEFAULT_LABELS
    const minLength = options.minLength ?? 1

    const checks = criteria.map((c) => ({
        id: c.id,
        label: c.label,
        passed: c.test(password),
    }))

    if (!password || password.length < minLength) {
        return {
            score: 0,
            level: 0,
            label: labels[0],
            checks,
            suggestion: 'Start typing to see your password strength.',
        }
    }

    // Length contribution: 0–35 points, scaling smoothly through 16 chars.
    const lengthScore = Math.min(35, Math.round((password.length / 16) * 35))

    // Diversity contribution: 0–40 points, weighted by unique class count.
    const classes = [
        /[a-z]/.test(password),
        /[A-Z]/.test(password),
        /\d/.test(password),
        /[^A-Za-z0-9]/.test(password),
    ].filter(Boolean).length
    const diversityScore = classes * 10

    // Criteria contribution: each satisfied custom criterion adds a small bonus.
    const passed = checks.filter((c) => c.passed).length
    const criteriaScore = Math.min(25, Math.round((passed / checks.length) * 25))

    const penalty = predictabilityPenalty(password)
    const raw = lengthScore + diversityScore + criteriaScore - penalty
    const score = Math.max(0, Math.min(100, raw))

    let level: StrengthLevel = 0
    if (score >= 85) level = 4
    else if (score >= 65) level = 3
    else if (score >= 45) level = 2
    else if (score >= 20) level = 1

    // Build a single, prioritized suggestion.
    let suggestion = 'Great password — hard to guess.'
    if (level < 4) {
        const failing = checks.find((c) => !c.passed)
        if (password.length < 12) {
            suggestion = 'Add more characters — aim for 12 or more.'
        } else if (failing) {
            suggestion = `Try to: ${failing.label.toLowerCase()}.`
        } else if (penalty > 0) {
            suggestion = 'Avoid repeats, sequences, and common words.'
        } else if (classes < 3) {
            suggestion = 'Mix letters, numbers, and symbols.'
        }
    }

    return {
        score,
        level,
        label: labels[level],
        checks,
        suggestion,
    }
}
