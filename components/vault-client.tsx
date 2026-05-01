"use client";

import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { lockVault } from "@/lib/actions";
import type { VaultEntryDetail, VaultEntrySummary } from "@/lib/types";
import { LockKeyhole, Plus, Search, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState, useTransition } from "react";
import { EntryCard } from "./entry-card";
import { EntryDialog } from "./entry-dialog";
import { InputGroup, InputGroupAddon, InputGroupInput } from "./ui/input-group";

type Props = {
  entries: VaultEntrySummary[];
};

const IDLE_LOCK_MS = 15 * 60 * 1000; // 15 minutes

export function VaultClient({ entries }: Props) {
  const [query, setQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<VaultEntryDetail | null>(null);
  const [lockedLocally, setLockedLocally] = useState(false);
  const [, startLock] = useTransition();

  // Auto-lock on idle
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function reset() {
      clearTimeout(timer);
      timer = setTimeout(() => {
        setDialogOpen(false);
        setEditing(null);
        setLockedLocally(true);
        startLock(() => {
          lockVault();
        });
      }, IDLE_LOCK_MS);
    }
    const events = [
      "mousemove",
      "keydown",
      "mousedown",
      "touchstart",
      "scroll",
    ];
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, []);

  const filtered = useMemo(() => {
    if (!query.trim()) return entries;
    const q = query.toLowerCase();
    return entries.filter(
      (e) =>
        e.serviceName.toLowerCase().includes(q) ||
        e.identifier.toLowerCase().includes(q) ||
        (e.serviceUrl?.toLowerCase().includes(q) ?? false),
    );
  }, [entries, query]);

  function handleEdit(entry: VaultEntryDetail) {
    setEditing(entry);
    setDialogOpen(true);
  }

  function handleNew() {
    setEditing(null);
    setDialogOpen(true);
  }

  function handleLock() {
    setDialogOpen(false);
    setEditing(null);
    setLockedLocally(true);
    startLock(() => {
      lockVault();
    });
  }

  if (lockedLocally) {
    return null;
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-4 py-6 sm:py-8">
      {/* Header */}
      <header className="flex items-center justify-between gap-4 pb-6">
        <div className="flex items-center gap-2.5">
          <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10">
            <ShieldCheck className="size-5 text-primary" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-semibold leading-none tracking-tight">Vault</h1>
            <p className="mt-1 text-xs text-muted-foreground">
              {entries.length} {entries.length === 1 ? "entry" : "entries"}
            </p>
          </div>
        </div>
        <Button variant="ghost" onClick={handleLock} className="gap-2">
          <LockKeyhole aria-hidden="true" />
          Lock
        </Button>
      </header>

      {/* Search + New */}
      <div className="flex items-center gap-2 pb-5">
        <InputGroup className="has-[[data-slot=input-group-control]:focus-visible]:ring-0 has-[[data-slot=input-group-control]]:bg-background has-[[data-slot=input-group-control]:focus-visible]:border-primary/50">
          <InputGroupInput
            placeholder="Search services or logins"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <InputGroupAddon align={"inline-start"}>
            <Search aria-hidden="true" className="text-muted-foreground" />
          </InputGroupAddon>
        </InputGroup>
        <Button onClick={handleNew}>
          <Plus aria-hidden="true" />
          New
        </Button>
      </div>

      {/* List */}
      <div className="flex-1">
        {filtered.length === 0 ? (
          entries.length === 0 ? (
            <Empty className="border border-dashed">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ShieldCheck aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>Your vault is empty</EmptyTitle>
                <EmptyDescription>
                  Add your first credential to get started. All passwords are
                  encrypted with your PIN.
                </EmptyDescription>
              </EmptyHeader>
              <Button onClick={handleNew} className="gap-2">
                <Plus className="size-4" aria-hidden="true" />
                Create your first entry
              </Button>
            </Empty>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <p className="text-sm font-medium">No matches</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Try a different search term.
              </p>
            </div>
          )
        ) : (
          <div className="space-y-3">
            {filtered.map((entry) => (
              <EntryCard key={entry.id} entry={entry} onEdit={handleEdit} />
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <footer className="mt-8 border-t border-border pt-4 text-center text-xs text-muted-foreground">
        <p>Auto-locks after 15 minutes of inactivity</p>
      </footer>

      <EntryDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        entry={editing}
      />
    </div>
  );
}
