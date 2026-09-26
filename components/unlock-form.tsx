"use client";

import { PIN_LENGTH, PIN_REGEX } from "@/lib/auth-policy";
import { unlockWithPin } from "@/lib/actions";
import { Lock } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { PinInput } from "./pin-input";

type Props = {
  initialLockedUntil: number | null;
  initialAttempts: number;
};

export function UnlockForm({ initialLockedUntil, initialAttempts }: Props) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [lockedUntil, setLockedUntil] = useState<number | null>(
    initialLockedUntil,
  );
  const [attempts, setAttempts] = useState(initialAttempts);
  const [now, setNow] = useState(() => Date.now());
  const [isPending, startTransition] = useTransition();

  const isLocked = lockedUntil !== null && lockedUntil > now;
  const remaining = isLocked ? Math.ceil((lockedUntil! - now) / 1000) : 0;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (pin.length === PIN_LENGTH) {
      if (isLocked) return;
      if (!PIN_REGEX.test(pin)) {
        setError(`PIN must be ${PIN_LENGTH} digits.`);
        return;
      }
      startTransition(async () => {
        const res = await unlockWithPin(pin);
        if (res?.error) {
          setError(res.error);
          setPin("");
          if (typeof res.failedAttempts === "number")
            setAttempts(res.failedAttempts);
          if (res.lockedUntil) setLockedUntil(res.lockedUntil);
        }
      });
    }
  }, [pin, isLocked]);

  function formatTime(secs: number) {
    if (secs < 60) return `${secs}s`;
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}m ${s.toString().padStart(2, "0")}s`;
  }

  return (
    <div className="w-full max-w-sm space-y-4">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
          <Lock className="size-6 text-primary" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-balance">
            Enter your PIN
          </h1>
          <p className="text-sm text-muted-foreground text-pretty">
            Unlock your vault to access your passwords.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-4 flex-col justify-center">
        <PinInput
          value={pin}
          onChange={(v) => {
            setPin(v);
            setError(null);
          }}
          disabled={isLocked || isPending}
          error={!!error}
        />

        {isLocked ? (
          <p className="text-center text-sm text-destructive" role="alert">
            Vault locked. Try again in{" "}
            <span className="font-mono font-medium">
              {formatTime(remaining)}
            </span>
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
            Enter {PIN_LENGTH} digits
          </p>
        )}
      </div>
    </div>
  );
}
