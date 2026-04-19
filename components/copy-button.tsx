"use client"

import { useState } from "react"
import { Check, Copy } from "lucide-react"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import { cn } from "@/lib/utils"

type Props = {
  value: string
  label?: string
  className?: string
  size?: "sm" | "icon"
}

export function CopyButton({ value, label = "Value", className, size = "icon" }: Props) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      toast.success(`${label} copied`, { duration: 1500 })
      setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error("Failed to copy")
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size={size === "sm" ? "sm" : "icon"}
      onClick={copy}
      className={cn("size-8 shrink-0", size === "sm" && "w-auto px-2", className)}
      aria-label={`Copy ${label.toLowerCase()}`}
      disabled={copied}
    >
      {copied ? (
        <Check className="size-4 text-emerald-600 dark:text-emerald-500" aria-hidden="true" />
      ) : (
        <Copy className="size-4" aria-hidden="true" />
      )}
    </Button>
  )
}
