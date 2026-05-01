"use client";

import { Button } from "@/components/ui/button";
import { setupPin } from "@/lib/actions";
import { AlertTriangle, Shield } from "lucide-react";
import { useState, useTransition } from "react";
import { PinInput } from "./pin-input";

export function SetupForm() {
  const [step, setStep] = useState<"create" | "confirm">("create");
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function validatePin(value: string) {
    return /^\d{6}$/.test(value);
  }

  function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validatePin(pin)) {
      setError("PIN must be 6 to 12 digits.");
      return;
    }
    setError(null);
    setTimeout(() => {
      setStep("confirm");
    }, 150);
  }

  function handleConfirmSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validatePin(confirm)) {
      setError("PIN must be 6 to 12 digits.");
      return;
    }
    if (confirm !== pin) {
      setError("PINs don't match. Try again.");
      setConfirm("");
      return;
    }
    startTransition(async () => {
      const res = await setupPin(pin, confirm);
      if (res?.error) {
        setError(res.error);
        setConfirm("");
        setStep("create");
        setPin("");
      }
    });
  }

  function handleBack() {
    setStep("create");
    setPin("");
    setConfirm("");
    setError(null);
  }

  return (
    <div className="w-full max-w-sm space-y-8">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
          <Shield className="size-6 text-primary" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-balance">
            Create your vault
          </h1>
          <p className="text-sm text-muted-foreground text-pretty">
            {step === "create"
              ? "Choose a 6-12 digit PIN to protect your passwords."
              : "Enter the PIN again to confirm."}
          </p>
        </div>
      </div>

      <div className="space-y-4">
        {step === "create" ? (
          <form onSubmit={handleCreateSubmit}>
            <PinInput
              value={pin}
              onChange={(v) => {
                setPin(v);
                setError(null);
              }}
              autoComplete="new-password"
              autoFocus
              error={!!error}
            />
            <Button type="submit" className="w-full" disabled={isPending}>
              Continue
            </Button>
          </form>
        ) : (
          <form onSubmit={handleConfirmSubmit}>
            <PinInput
              value={confirm}
              onChange={(v) => {
                setConfirm(v);
                setError(null);
              }}
              autoComplete="new-password"
              autoFocus
              disabled={isPending}
              error={!!error}
            />
            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending ? "Creating..." : "Create vault"}
            </Button>
          </form>
        )}

        {error && (
          <p className="text-center text-sm text-destructive" role="alert">
            {error}
          </p>
        )}

        {step === "confirm" && (
          <div className="flex justify-center">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleBack}
              disabled={isPending}
            >
              Change PIN
            </Button>
          </div>
        )}
      </div>

      <div className="rounded-lg border border-border bg-muted/30 p-4">
        <div className="flex gap-3">
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <div className="space-y-1 text-xs text-muted-foreground">
            <p className="font-medium text-foreground">Important</p>
            <p className="leading-relaxed">
              Your PIN encrypts your vault. If you forget it, your passwords
              cannot be recovered. Store it somewhere safe.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
