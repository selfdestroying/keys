'use client'

import { PasswordStrength as PasswordStrengthType, VaultEntryDetail } from "@/lib/types"
import { Progress } from "./ui/progress"
import { StrengthLevel } from "@/lib/password-strength"
import { useId } from "react"
import { cn } from "@/lib/utils"
import { Check, X } from "lucide-react"

interface PasswordStrengthProps {
    detail: VaultEntryDetail
}

const SEGMENT_COUNT = 5
/**
 * Maps a strength level to a Tailwind background class. Uses semantic tokens
 * plus a single accent for the "strong" tier so the component blends with the
 * host theme.
 */
const SEGMENT_TONE: Record<StrengthLevel, string> = {
    0: 'bg-destructive',
    1: 'bg-destructive',
    2: 'bg-amber-500',
    3: 'bg-amber-500',
    4: 'bg-primary',
}

const TEXT_TONE: Record<StrengthLevel, string> = {
    0: 'text-muted-foreground',
    1: 'text-destructive',
    2: 'text-amber-600 dark:text-amber-500',
    3: 'text-amber-600 dark:text-amber-500',
    4: 'text-primary',
}

export default function PasswordStrength({ detail }: PasswordStrengthProps) {
    const segmentsActive = Math.max(1, Math.ceil((detail.strength.score / 100) * SEGMENT_COUNT))
    const meterId = useId()
    const helpId = useId()
    return (
        <div className="flex w-full flex-col gap-2">
            <div
                id={meterId}
                role="meter"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={detail.strength.score}
                aria-valuetext={`${detail.strength.label}, ${detail.strength.score} of 100`}
                aria-label="Password strength"
                className="flex flex-col gap-2"
            >
                <div className={cn('flex h-1.5 w-full gap-1')}>
                    {Array.from({ length: SEGMENT_COUNT }).map((_, i) => {
                        const filled = i < segmentsActive
                        return (
                            <div
                                key={i}
                                className={cn(
                                    'h-full flex-1 rounded-full bg-muted transition-colors duration-300',
                                    filled && SEGMENT_TONE[detail.strength.level],
                                )}
                            />
                        )
                    })}
                </div>

                <div className="flex items-baseline justify-between gap-2">
                    <span
                        className={cn(
                            'text-xs font-medium tabular-nums transition-colors',
                            TEXT_TONE[detail.strength.level],
                        )}
                    >
                        {detail.strength.label}
                    </span>
                    <span
                        id={helpId}
                        className={cn(
                            'text-right text-xs text-muted-foreground',
                        )}
                    >
                        {detail.strength.suggestion}
                    </span>
                </div>
            </div >
            <ul
                aria-label="Password requirements"
                className={cn('grid gap-1.5 sm:grid-cols-2')}
            >
                {detail.strength.checks.map((check) => (
                    <li
                        key={check.id}
                        className={cn(
                            'flex items-center gap-2 text-xs transition-colors',
                            check.passed
                                ? 'text-foreground'
                                : 'text-muted-foreground',
                        )}
                    >
                        <span
                            aria-hidden
                            className={cn(
                                'flex size-4 shrink-0 items-center justify-center transition-colors',
                                check.passed
                                    ? 'text-primary'
                                    : 'text-muted-foreground',
                            )}
                        >
                            {check.passed ? (
                                <Check className="size-3" strokeWidth={3} />
                            ) : (
                                <X className="size-3" strokeWidth={2.5} />
                            )}
                        </span>
                        <span>{check.label}</span>
                        <span className="sr-only">
                            {check.passed ? 'satisfied' : 'not yet satisfied'}
                        </span>
                    </li>
                ))}
            </ul>
        </div>
    )
}