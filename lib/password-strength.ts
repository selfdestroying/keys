/**
 * Password strength scoring utilities.
 *
 * Evaluates a password across three axes:
 *   - Length
 *   - Character diversity (lower / upper / number / symbol)
 *   - Unpredictability (repeats, sequences, common patterns)
 */

export type StrengthLevel = 0 | 1 | 2 | 3 | 4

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

const CRITERIA: Array<{
    id: string
    label: string
    test: (password: string) => boolean
}> = [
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

const LABELS: [string, string, string, string, string] = [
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

type PredictabilitySignals = {
    penalty: number
    hasRepeats: boolean
    hasSequence: boolean
    hasCommonPattern: boolean
}

/**
 * Penalty for predictable patterns: repeats, ascending/descending sequences,
 * and common dictionary words. Returns aggregate penalty plus flags used to
 * cap the final tier for obviously patterned passwords.
 */
function analyzePredictability(password: string): PredictabilitySignals {
    if (!password) {
        return {
            penalty: 0,
            hasRepeats: false,
            hasSequence: false,
            hasCommonPattern: false,
        }
    }

    let penalty = 0
    const lower = password.toLowerCase()
    let hasRepeats = false
    let hasSequence = false
    let hasCommonPattern = false

    // Repeated characters (e.g. "aaaa", "1111").
    const repeats = lower.match(/(.)\1{2,}/g)
    if (repeats) {
        hasRepeats = true
        penalty += Math.min(24, repeats.reduce((sum, repeat) => sum + repeat.length * 2, 0))
    }

    // Ascending or descending alphanumeric sequences of 4+.
    let sequenceRun = 1
    for (let i = 1; i < lower.length; i++) {
        const delta = lower.charCodeAt(i) - lower.charCodeAt(i - 1)
        if (delta === 1 || delta === -1) {
            sequenceRun += 1
            continue
        }

        if (sequenceRun >= 4) {
            hasSequence = true
            penalty += Math.min(24, sequenceRun * 3)
        }
        sequenceRun = 1
    }
    if (sequenceRun >= 4) {
        hasSequence = true
        penalty += Math.min(24, sequenceRun * 3)
    }

    // Common dictionary fragments.
    for (const term of COMMON_PATTERNS) {
        if (lower.includes(term)) {
            hasCommonPattern = true
            penalty += 18
            break
        }
    }

    return {
        penalty: Math.min(60, penalty),
        hasRepeats,
        hasSequence,
        hasCommonPattern,
    }
}

/**
 * Evaluates a password and returns its strength score, tier, criteria status,
 * and a contextual suggestion.
 */
export function evaluatePassword(password: string): PasswordStrengthResult {
    const checks = CRITERIA.map((c) => ({
        id: c.id,
        label: c.label,
        passed: c.test(password),
    }))

    if (!password) {
        return {
            score: 0,
            level: 0,
            label: LABELS[0],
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

    // Criteria contribution: each satisfied criterion adds a small bonus.
    const passed = checks.filter((c) => c.passed).length
    const criteriaScore = Math.min(25, Math.round((passed / checks.length) * 25))

    const { penalty, hasRepeats, hasSequence, hasCommonPattern } =
        analyzePredictability(password)
    const raw = lengthScore + diversityScore + criteriaScore - penalty
    const score = Math.max(0, Math.min(100, raw))

    let level: StrengthLevel = 0
    if (score >= 85) level = 4
    else if (score >= 65) level = 3
    else if (score >= 45) level = 2
    else if (score >= 20) level = 1

    if (hasCommonPattern) {
        level = Math.min(level, 1) as StrengthLevel
    } else if (hasRepeats || hasSequence) {
        level = Math.min(level, 2) as StrengthLevel
    }

    // Build a single, prioritized suggestion.
    let suggestion = 'Great password — hard to guess.'
    if (password.length < 12) {
        suggestion = 'Add more characters — aim for 12 or more.'
    } else if (hasCommonPattern || hasRepeats || hasSequence) {
        suggestion = 'Avoid repeats, sequences, and common words.'
    } else {
        const failing = checks.find((c) => !c.passed)
        if (failing) {
            suggestion = `Try to: ${failing.label.toLowerCase()}.`
        } else if (classes < 3) {
            suggestion = 'Mix letters, numbers, and symbols.'
        }
    }

    return {
        score,
        level,
        label: LABELS[level],
        checks,
        suggestion,
    }
}
