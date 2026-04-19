"use client"

import { useEffect, useRef } from "react"
import { cn } from "@/lib/utils"

type Props = {
  value: string
  onChange: (value: string) => void
  onComplete?: (value: string) => void
  disabled?: boolean
  error?: boolean
  autoFocus?: boolean
}

export function PinInput({ value, onChange, onComplete, disabled, error, autoFocus }: Props) {
  const refs = useRef<Array<HTMLInputElement | null>>([])

  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus()
  }, [autoFocus])

  useEffect(() => {
    if (value.length === 4 && onComplete) {
      onComplete(value)
    }
  }, [value, onComplete])

  const digits = [0, 1, 2, 3].map((i) => value[i] ?? "")

  function setDigit(index: number, digit: string) {
    const clean = digit.replace(/\D/g, "")
    if (!clean) return
    const next = value.split("")
    next[index] = clean[0]
    const newValue = next.join("").slice(0, 4)
    onChange(newValue)
    if (index < 3) refs.current[index + 1]?.focus()
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace") {
      e.preventDefault()
      const next = value.split("")
      if (next[index]) {
        next[index] = ""
        onChange(next.join(""))
      } else if (index > 0) {
        next[index - 1] = ""
        onChange(next.join(""))
        refs.current[index - 1]?.focus()
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      refs.current[index - 1]?.focus()
    } else if (e.key === "ArrowRight" && index < 3) {
      refs.current[index + 1]?.focus()
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    e.preventDefault()
    const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 4)
    if (text) {
      onChange(text)
      refs.current[Math.min(text.length, 3)]?.focus()
    }
  }

  return (
    <div
      className={cn(
        "flex items-center justify-center gap-3",
        error && "animate-[shake_0.4s_ease-in-out]",
      )}
    >
      {digits.map((digit, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
          type="password"
          inputMode="numeric"
          pattern="\d*"
          maxLength={1}
          value={digit}
          disabled={disabled}
          onChange={(e) => setDigit(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onPaste={handlePaste}
          onFocus={(e) => e.target.select()}
          className={cn(
            "size-14 rounded-lg border bg-background text-center font-mono text-2xl font-semibold",
            "outline-none transition-all focus:border-primary focus:ring-2 focus:ring-primary/20",
            "disabled:cursor-not-allowed disabled:opacity-50",
            error ? "border-destructive" : "border-border",
            digit && !error && "border-primary",
          )}
          aria-label={`PIN digit ${i + 1}`}
        />
      ))}
      <style jsx>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-8px); }
          75% { transform: translateX(8px); }
        }
      `}</style>
    </div>
  )
}
