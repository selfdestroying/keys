"use client"

import { useState, useTransition } from "react"
import { Eye, EyeOff, Mail, User, Pencil, Trash2, Globe } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { toast } from "sonner"
import { CopyButton } from "./copy-button"
import { deleteEntry } from "@/lib/actions"
import type { VaultEntry } from "@/lib/types"
import Image from "next/image"

type Props = {
  entry: VaultEntry
  onEdit: (entry: VaultEntry) => void
}

export function EntryCard({ entry, onEdit }: Props) {
  const [revealed, setRevealed] = useState(false)
  const [isDeleting, startDelete] = useTransition()

  function handleDelete() {
    startDelete(async () => {
      const res = await deleteEntry(entry.id)
      if (res.error) {
        toast.error(res.error)
      } else {
        toast.success("Entry deleted")
      }
    })
  }

  const faviconUrl = entry.serviceUrl
    ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(entry.serviceUrl)}&sz=64`
    : null

  const initial = entry.serviceName.charAt(0).toUpperCase()

  return (
    <div className="group rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/30">
      <div className="flex items-start gap-3">
        {/* Icon */}
        <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/30">
          {faviconUrl ? (
            <Image
              src={faviconUrl || "/placeholder.svg"}
              alt=""
              className="size-5"
              onError={(e) => {
                e.currentTarget.style.display = "none"
              }}
              width={20}
              height={20}
            />
          ) : (
            <span className="font-mono text-sm font-semibold text-muted-foreground">{initial}</span>
          )}
        </div>

        {/* Content */}
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate font-medium leading-tight">{entry.serviceName}</h3>
              {entry.serviceUrl && (
                <a
                  href={entry.serviceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                >
                  <Globe className="size-3" aria-hidden="true" />
                  <span className="truncate">{new URL(entry.serviceUrl).hostname}</span>
                </a>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-0.5">
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                onClick={() => onEdit(entry)}
                aria-label="Edit entry"
              >
                <Pencil className="size-3.5" aria-hidden="true" />
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="destructive"
                    size="icon"
                    aria-label="Delete entry"

                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete this entry?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will permanently delete the credentials for{" "}
                      <span className="font-medium text-foreground">{entry.serviceName}</span>. This
                      action cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleDelete}
                      disabled={isDeleting}
                      className="bg-destructive text-white hover:bg-destructive/90"
                    >
                      Delete
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>

          {/* Identifier */}
          <div className="flex items-center gap-2 rounded-md bg-muted/30 px-2.5 py-1.5">
            {entry.authType === "email" ? (
              <Mail className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            ) : (
              <User className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            )}
            <span className="min-w-0 flex-1 truncate font-mono text-sm">{entry.identifier}</span>
            <CopyButton
              value={entry.identifier}
              label={entry.authType === "email" ? "Email" : "Username"}
            />
          </div>

          {/* Password */}
          <div className="flex items-center gap-2 rounded-md bg-muted/30 px-2.5 py-1.5">
            <span className="min-w-0 flex-1 truncate font-mono text-sm">
              {revealed ? entry.password : "•".repeat(Math.min(entry.password.length, 16))}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 shrink-0"
              onClick={() => setRevealed((r) => !r)}
              aria-label={revealed ? "Hide password" : "Show password"}
            >
              {revealed ? (
                <EyeOff className="size-4" aria-hidden="true" />
              ) : (
                <Eye className="size-4" aria-hidden="true" />
              )}
            </Button>
            <CopyButton value={entry.password} label="Password" />
          </div>

          {entry.notes && (
            <p className="whitespace-pre-wrap rounded-md bg-muted/30 px-2.5 py-1.5 text-xs text-muted-foreground">
              {entry.notes}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
