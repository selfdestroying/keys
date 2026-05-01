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
  size?: "sm" | "icon";
};

export function CopyButton({
  value,
  getValue,
  label = "Value",
  className,
  size = "icon",
}: Props) {
  const [copied, setCopied] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  async function copy() {
    try {
      setIsLoading(true);
      const resolved = value ?? (await getValue?.());
      if (!resolved) {
        toast.error(`${label} unavailable`);
        return;
      }
      await navigator.clipboard.writeText(resolved);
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
      size={size === "sm" ? "sm" : "icon"}
      onClick={copy}
      className={cn(
        "size-8 shrink-0",
        size === "sm" && "w-auto px-2",
        className,
      )}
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
