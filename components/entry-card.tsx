"use client";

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
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { deleteEntry, getEntryDetail } from "@/lib/actions";
import type { VaultEntryDetail, VaultEntrySummary } from "@/lib/types";
import { getHostname } from "@/lib/utils";
import {
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Mail,
  Pencil,
  Trash,
  User,
} from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { CopyButton } from "./copy-button";
import PasswordStrength from "./password-strength";

type Props = {
  entry: VaultEntrySummary;
  onEdit: (entry: VaultEntryDetail) => void;
};

export function EntryCard({ entry, onEdit }: Props) {
  const [detail, setDetail] = useState<VaultEntryDetail | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [isDeleting, startDelete] = useTransition();

  async function loadDetail(): Promise<VaultEntryDetail | null> {
    if (detail) return detail;
    setIsLoadingDetail(true);
    try {
      const res = await getEntryDetail(entry.id);
      if (res.error || !res.entry) {
        toast.error(res.error ?? "Unable to load entry");
        return null;
      }
      setDetail(res.entry);
      return res.entry;
    } finally {
      setIsLoadingDetail(false);
    }
  }

  async function handleReveal() {
    if (revealed) {
      setRevealed(false);
      setDetail(null); // don't keep the plaintext password in memory once hidden
      return;
    }
    const loaded = await loadDetail();
    if (loaded) setRevealed(true);
  }

  async function handleEdit() {
    const loaded = await loadDetail();
    if (loaded) onEdit(loaded);
  }

  function handleDelete() {
    setDetail(null);
    setRevealed(false);
    startDelete(async () => {
      const res = await deleteEntry(entry.id);
      if (res.error) {
        toast.error(res.error);
      } else {
        // No router.refresh(): the action already calls revalidatePath("/vault").
        toast.success("Entry deleted");
      }
    });
  }

  const initial = entry.serviceName.charAt(0).toUpperCase();
  const passwordPreview = revealed && detail ? detail.password : "••••••••••••";
  const [iconFailed, setIconFailed] = useState(false);
  const faviconUrl =
    entry.serviceUrl && !entry.hideIcon && !iconFailed
      ? `/api/favicon?domain=${encodeURIComponent(getHostname(entry.serviceUrl))}`
      : null;

  return (
    <div className="group rounded-xl border border-border/30 bg-card p-4 transition-colors hover:border-primary/50">
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center border border-border/30 justify-center overflow-hidden rounded-lg bg-muted/30">
          {faviconUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={faviconUrl}
              alt=""
              className="size-5"
              onError={() => setIconFailed(true)}
            />
          ) : (
            <span className="font-mono text-sm font-semibold text-muted-foreground">
              {initial}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate font-medium leading-tight">
                {entry.serviceName}
              </h3>
              {entry.serviceUrl && (
                <a
                  href={entry.serviceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary"
                >
                  <Globe className="size-3" aria-hidden="true" />
                  <span className="truncate">
                    {getHostname(entry.serviceUrl)}
                  </span>
                </a>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                onClick={handleEdit}
                disabled={isLoadingDetail}
                aria-label="Edit entry"
              >
                <Pencil className="size-3.5" aria-hidden="true" />
              </Button>
              <AlertDialog>
                <AlertDialogTrigger
                  render={
                    <Button
                      variant="destructive"
                      size="icon"
                      aria-label="Delete entry"
                    />
                  }
                >
                  <Trash className="size-3.5" aria-hidden="true" />
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete this entry?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will permanently delete the credentials for{" "}
                      <span className="font-medium text-foreground">
                        {entry.serviceName}
                      </span>
                      . This action cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleDelete}
                      variant={"destructive"}
                      disabled={isDeleting}
                    >
                      Delete
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-md bg-muted/30 px-2.5 py-1.5">
            {entry.authType === "email" ? (
              <Mail
                className="size-3.5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            ) : (
              <User
                className="size-3.5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            )}
            <span className="min-w-0 flex-1 truncate font-mono text-sm">
              {entry.identifier}
            </span>
            <CopyButton
              value={entry.identifier}
              label={entry.authType === "email" ? "Email" : "Username"}
            />
          </div>

          <div className="rounded-md bg-muted/30 px-2.5 py-1.5">
            <div className="flex items-center gap-2">
              <KeyRound
                className="size-3.5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 truncate font-mono text-sm">
                {passwordPreview}
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 shrink-0"
                onClick={handleReveal}
                disabled={isLoadingDetail}
                aria-label={revealed ? "Hide password" : "Show password"}
              >
                {revealed ? (
                  <EyeOff className="size-4" aria-hidden="true" />
                ) : (
                  <Eye className="size-4" aria-hidden="true" />
                )}
              </Button>
              <CopyButton
                getValue={async () => (await loadDetail())?.password}
                label="Password"
                sensitive
              />
            </div>
            {revealed && detail && (
              <PasswordStrength strength={detail.strength} />
            )}
          </div>

          {revealed && detail?.notes && (
            <p className="whitespace-pre-wrap rounded-md bg-muted/30 px-2.5 py-1.5 text-xs text-muted-foreground">
              {detail.notes}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
