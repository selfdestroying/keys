"use client";

import { unlockWithMasterPassword } from "@/lib/actions";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { useState, useTransition } from "react";
import { Button } from "./ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "./ui/input-group";

export function MasterPasswordForm() {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await unlockWithMasterPassword(password);
      if (res?.error) {
        setError(res.error);
        setPassword("");
      }
    });
  }

  return (
    <div className="w-full max-w-sm space-y-4">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
          <ShieldCheck className="size-6 text-primary" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-balance">
            Master Password
          </h1>
          <p className="text-sm text-muted-foreground text-pretty">
            Enter your master password to decrypt the vault.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <InputGroup className="has-[[data-slot=input-group-control]:focus-visible]:ring-0 has-data-[slot=input-group-control]:bg-background has-[[data-slot=input-group-control]:focus-visible]:border-primary/50">
          <InputGroupInput
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError(null);
            }}
            placeholder="Enter master password"
            disabled={isPending}
            autoFocus
            autoComplete="current-password"
          />
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <EyeOff aria-hidden="true" />
              ) : (
                <Eye aria-hidden="true" />
              )}
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>

        {error && (
          <p className="text-center text-sm text-destructive" role="alert">
            {error}
          </p>
        )}

        <Button
          type="submit"
          className="w-full"
          disabled={isPending || !password}
        >
          {isPending ? "Decrypting..." : "Unlock Vault"}
        </Button>
      </form>
    </div>
  );
}
