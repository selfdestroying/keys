"use client"

import { useEffect, useState, useTransition } from "react"
import { Lock } from "lucide-react"
import { PinInput } from "./pin-input"
import { unlockVault } from "@/lib/actions"

type Props = {
  initialLockedUntil: number | null
  initialAttempts: number
}

export function UnlockForm({ initialLockedUntil, initialAttempts }: Props) {
  const [pin, setPin] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [lockedUntil, setLockedUntil] = useState<number | null>(initialLockedUntil)
  const [attempts, setAttempts] = useState(initialAttempts)
  const [now, setNow] = useState(() => Date.now())
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  const isLocked = lockedUntil !== null && lockedUntil > now
  const remaining = isLocked ? Math.ceil((lockedUntil! - now) / 1000) : 0

  function formatTime(secs: number) {
    if (secs < 60) return `${secs}s`
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return `${m}m ${s.toString().padStart(2, "0")}s`
  }

  function handleComplete(value: string) {
    if (isLocked) return
    startTransition(async () => {
      const res = await unlockVault(value)
      if (res?.error) {
        setError(res.error)
        setPin("")
        setAttempts((a) => a + 1)
        if (res.lockedUntil) setLockedUntil(res.lockedUntil)
      }
    })
  }

  return (
    <div className="w-full max-w-sm space-y-8">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
          <Lock className="size-6 text-primary" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-balance">Enter your PIN</h1>
          <p className="text-sm text-muted-foreground text-pretty">
            Unlock your vault to access your passwords.
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <PinInput
          value={pin}
          onChange={(v) => {
            setPin(v)
            setError(null)
          }}
          onComplete={handleComplete}
          autoFocus
          disabled={isLocked || isPending}
          error={!!error}
        />

        {isLocked ? (
          <p className="text-center text-sm text-destructive" role="alert">
            Vault locked. Try again in{" "}
            <span className="font-mono font-medium">{formatTime(remaining)}</span>
          </p>
        ) : error ? (
          <p className="text-center text-sm text-destructive" role="alert">
            {error}
            {attempts >= 2 && (
              <span className="ml-1 text-muted-foreground">
                ({attempts} failed {attempts === 1 ? "attempt" : "attempts"})
              </span>
            )}
          </p>
        ) : (
          <p className="text-center text-sm text-muted-foreground">
            Auto-submits after 4 digits
          </p>
        )}
      </div>
    </div>
  )
}
