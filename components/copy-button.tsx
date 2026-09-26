"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

type Props = {
  value?: string;
  getValue?: () => Promise<string | null | undefined>;
  label?: string;
  className?: string;
  /** Auto-wipe the clipboard ~20s after copying (for secrets like passwords). */
  sensitive?: boolean;
};

const CLIPBOARD_TTL_MS = 20_000;

export function CopyButton({
  value,
  getValue,
  label = "Value",
  className,
  sensitive,
}: Props) {
  const [copied, setCopied] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Best-effort clipboard wipe: only overwrite if it still holds the secret, so
  // we never clobber something the user copied afterwards. Where readText is
  // denied (e.g. Firefox) we leave the clipboard alone; OS clipboard-history
  // tools can still retain it — a platform limitation, not fixable here.
  function scheduleWipe(secret: string) {
    setTimeout(async () => {
      try {
        if ((await navigator.clipboard.readText()) === secret) {
          await navigator.clipboard.writeText("");
        }
      } catch {
        // read/write denied — nothing safe to do.
      }
    }, CLIPBOARD_TTL_MS);
  }

  async function copy() {
    try {
      setIsLoading(true);
      const resolved = value ?? (await getValue?.());
      if (!resolved) {
        toast.error(`${label} unavailable`);
        return;
      }
      await navigator.clipboard.writeText(resolved);
      if (sensitive) scheduleWipe(resolved);
      setCopied(true);
      toast.success(`${label} copied`, { duration: 1500 });
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Failed to copy");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={copy}
      className={cn("size-8 shrink-0", className)}
      aria-label={`Copy ${label.toLowerCase()}`}
      disabled={copied || isLoading}
    >
      {copied ? (
        <Check
          className="size-4 text-primary dark:text-primary"
          aria-hidden="true"
        />
      ) : (
        <Copy className="size-4" aria-hidden="true" />
      )}
    </Button>
  );
}
