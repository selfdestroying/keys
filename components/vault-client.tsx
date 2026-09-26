"use client";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSection,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { fullLogout, lockVault, updateVaultPreferences } from "@/lib/actions";
import type {
  VaultEntryDetail,
  VaultEntrySummary,
  VaultLogoIcon,
  VaultThemePreset,
} from "@/lib/types";
import {
  DEFAULT_LOGO_ICON,
  renderVaultLogoIcon,
  VAULT_LOGO_ICON_OPTIONS,
} from "@/lib/vault-branding";
import {
  applyVaultThemePreset,
  DEFAULT_THEME_PRESET,
  VAULT_THEME_OPTIONS,
} from "@/lib/vault-theme";
import { LockKeyhole, LogOut, Palette, Pencil, Plus, Search } from "lucide-react";
import { useEffect, useMemo, useState, useTransition } from "react";
import { EntryCard } from "./entry-card";
import { EntryDialog } from "./entry-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { Input } from "./ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "./ui/input-group";

type Props = {
  entries: VaultEntrySummary[];
  corrupted: number;
  initialLogoIcon: VaultLogoIcon;
  initialVaultName: string;
  initialThemePreset: VaultThemePreset;
};

const IDLE_LOCK_MS = 15 * 60 * 1000; // 15 minutes

export function VaultClient({
  entries,
  corrupted,
  initialLogoIcon,
  initialVaultName,
  initialThemePreset,
}: Props) {
  const [query, setQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<VaultEntryDetail | null>(null);
  const [lockedLocally, setLockedLocally] = useState(false);
  const [logoIcon, setLogoIcon] = useState<VaultLogoIcon>(initialLogoIcon);
  const [vaultName, setVaultName] = useState(initialVaultName);
  const [themePreset, setThemePreset] =
    useState<VaultThemePreset>(initialThemePreset);
  const [nameDraft, setNameDraft] = useState(initialVaultName);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [nameDialogOpen, setNameDialogOpen] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [, startLock] = useTransition();
  const [isSavingIcon, startSavingIcon] = useTransition();
  const [isSavingName, startSavingName] = useTransition();
  const [isSavingTheme, startSavingTheme] = useTransition();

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

  useEffect(() => {
    applyVaultThemePreset(themePreset);
  }, [themePreset]);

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

  function handleFullLogout() {
    setDialogOpen(false);
    setEditing(null);
    setLockedLocally(true);
    startLock(() => {
      fullLogout();
    });
  }

  function handleNameDialogChange(open: boolean) {
    setNameDialogOpen(open);
    if (open) {
      setNameDraft(vaultName);
      setSaveError(null);
    }
  }

  function handleLogoIconChange(nextIcon: string) {
    const parsedIcon =
      VAULT_LOGO_ICON_OPTIONS.find((option) => option.value === nextIcon)
        ?.value ?? DEFAULT_LOGO_ICON;

    if (parsedIcon === logoIcon) {
      return;
    }

    const previousIcon = logoIcon;
    setSaveError(null);
    setLogoIcon(parsedIcon);

    startSavingIcon(async () => {
      const result = await updateVaultPreferences({ logoIcon: parsedIcon });
      if (result.error) {
        setLogoIcon(previousIcon);
        setSaveError(result.error);
      }
    });
  }

  function handleVaultNameSave() {
    const nextName = nameDraft.trim();
    if (!nextName || nextName === vaultName) {
      setNameDraft(vaultName);
      setNameDialogOpen(false);
      return;
    }

    const previousName = vaultName;
    setSaveError(null);
    setVaultName(nextName);

    startSavingName(async () => {
      const result = await updateVaultPreferences({ vaultName: nextName });
      if (result.error) {
        setVaultName(previousName);
        setSaveError(result.error);
        return;
      }

      setNameDraft(nextName);
      setNameDialogOpen(false);
    });
  }

  function handleThemePresetChange(nextPreset: string) {
    const parsedPreset =
      VAULT_THEME_OPTIONS.find((option) => option.value === nextPreset)
        ?.value ?? DEFAULT_THEME_PRESET;

    if (parsedPreset === themePreset) {
      return;
    }

    const previousPreset = themePreset;
    setSaveError(null);
    setThemePreset(parsedPreset);
    applyVaultThemePreset(parsedPreset);

    startSavingTheme(async () => {
      const result = await updateVaultPreferences({
        themePreset: parsedPreset,
      });
      if (result.error) {
        setThemePreset(previousPreset);
        applyVaultThemePreset(previousPreset);
        setSaveError(result.error);
      }
    });
  }

  if (lockedLocally) {
    return null;
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-4 py-6 sm:py-8">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 pb-6">
        <div className="flex items-center gap-2.5">
          <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            {renderVaultLogoIcon(logoIcon, {
              className: "size-5",
              "aria-hidden": true,
            })}
          </div>
          <div>
            <div className="flex gap-1">
              <h1 className="font-semibold leading-none tracking-tight">
                {vaultName}
              </h1>
              <Button
                variant="ghost"
                size={"icon-xs"}
                onClick={() => handleNameDialogChange(true)}
              >
                <Pencil className="text-muted-foreground" aria-hidden="true" />
              </Button>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {entries.length} {entries.length === 1 ? "entry" : "entries"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 sm:gap-2">
            <DropdownMenu open={settingsOpen} onOpenChange={setSettingsOpen}>
              <DropdownMenuTrigger
                render={
                  <Button variant="ghost" className="gap-2" aria-label="Theme" />
                }
              >
                <Palette aria-hidden="true" />
                <span className="hidden sm:inline">Theme</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80">
                <DropdownMenuLabel>Logo icon</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={logoIcon}
                  onValueChange={handleLogoIconChange}
                >
                  {VAULT_LOGO_ICON_OPTIONS.map((option) => {
                    const OptionIcon = option.icon;
                    return (
                      <DropdownMenuRadioItem
                        key={option.value}
                        value={option.value}
                      >
                        <OptionIcon aria-hidden="true" />
                        <span>{option.label}</span>
                      </DropdownMenuRadioItem>
                    );
                  })}
                </DropdownMenuRadioGroup>
                <DropdownMenuSeparator />
                <DropdownMenuLabel>Color scheme</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={themePreset}
                  onValueChange={handleThemePresetChange}
                >
                  {VAULT_THEME_OPTIONS.map((option) => (
                    <DropdownMenuRadioItem
                      key={option.value}
                      value={option.value}
                    >
                      <span className="flex items-center gap-2">
                        <span className="flex items-center gap-1">
                          {option.preview.map((color, index) => (
                            <span
                              key={`${option.value}-${index}`}
                              className="size-2.5 rounded-full border border-black/10 dark:border-white/10"
                              style={{ backgroundColor: color }}
                            />
                          ))}
                        </span>
                        <span>{option.label}</span>
                      </span>
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>

                {saveError || isSavingName ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuSection className="grid gap-1">
                      {saveError ? (
                        <p className="text-xs text-destructive">{saveError}</p>
                      ) : null}
                      {isSavingName ? (
                        <p className="text-xs text-muted-foreground">
                          Saving vault name...
                        </p>
                      ) : null}
                    </DropdownMenuSection>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              variant="ghost"
              onClick={handleLock}
              className="gap-2"
              aria-label="Lock"
            >
              <LockKeyhole aria-hidden="true" />
              <span className="hidden sm:inline">Lock</span>
            </Button>
            <Button
              variant="ghost"
              onClick={handleFullLogout}
              className="gap-2 text-muted-foreground"
              aria-label="Full Logout"
            >
              <LogOut />
              <span className="hidden sm:inline">Full Logout</span>
            </Button>
        </div>
      </header>

      {corrupted > 0 ? (
        <p
          className="mb-5 rounded-md border border-destructive/40 px-3 py-2 text-sm text-destructive"
          role="alert"
        >
          {corrupted} {corrupted === 1 ? "entry" : "entries"} could not be
          decrypted and {corrupted === 1 ? "is" : "are"} hidden. The remaining
          entries are unaffected.
        </p>
      ) : null}

      {/* Search + New */}
      <div className="flex items-center gap-2 pb-5">
        <InputGroup className="has-[[data-slot=input-group-control]:focus-visible]:ring-0 has-data-[slot=input-group-control]:bg-background has-data-[slot=input-group-control]:dark:bg-background has-[[data-slot=input-group-control]:focus-visible]:border-primary/50">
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
            <Empty className="border border-dashed bg-card">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  {renderVaultLogoIcon(logoIcon, { "aria-hidden": true })}
                </EmptyMedia>
                <EmptyTitle>Your vault is empty</EmptyTitle>
                <EmptyDescription>
                  Add your first credential to get started. Everything is
                  encrypted with your master password.
                </EmptyDescription>
              </EmptyHeader>
              <Button onClick={handleNew} className="gap-2">
                <Plus className="size-4" aria-hidden="true" />
                Create your first entry
              </Button>
            </Empty>
          ) : (
            <Empty className="border border-dashed bg-card">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Search />
                </EmptyMedia>
                <EmptyTitle>No matches</EmptyTitle>
                <EmptyDescription>
                  Try a different search term.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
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
      <Dialog open={nameDialogOpen} onOpenChange={handleNameDialogChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename vault</DialogTitle>
            <DialogDescription>
              Choose a short name for this vault. It will be saved in the local
              database.
            </DialogDescription>
          </DialogHeader>
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              handleVaultNameSave();
            }}
          >
            <label className="grid gap-1 text-xs font-medium">
              Vault name
              <Input
                value={nameDraft}
                onChange={(event) => setNameDraft(event.target.value)}
                maxLength={40}
                autoFocus
                className="focus-visible:ring-0 focus-visible:border-primary/50"
              />
            </label>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setNameDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSavingName}>
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
