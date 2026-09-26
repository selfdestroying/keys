"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createEntry, updateEntry } from "@/lib/actions";
import { getHostname, serviceNameFromUrl } from "@/lib/utils";
import { evaluatePassword } from "@/lib/password-strength";
import type { AuthType, VaultEntryDetail } from "@/lib/types";
import { Eye, EyeOff, Globe, Pencil, X } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { PasswordGenerator } from "./password-generator";
import PasswordStrength from "./password-strength";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "./ui/input-group";
import { Tabs, TabsList, TabsTrigger } from "./ui/tabs";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entry: VaultEntryDetail | null;
};

export function EntryDialog({ open, onOpenChange, entry }: Props) {
  const [serviceName, setServiceName] = useState("");
  const [serviceUrl, setServiceUrl] = useState("");
  const [authType, setAuthType] = useState<AuthType>("email");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [notes, setNotes] = useState("");
  const [hideIcon, setHideIcon] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [iconFailed, setIconFailed] = useState(false);
  const [debouncedUrl, setDebouncedUrl] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const passwordStrength = evaluatePassword(password);

  const faviconHost = getHostname(debouncedUrl);
  // Only a host with a dot is a real domain — skip requests for partial input.
  const canFavicon = faviconHost.includes(".");
  const faviconUrl =
    canFavicon && !hideIcon && !iconFailed
      ? `/api/favicon?domain=${encodeURIComponent(faviconHost)}`
      : null;

  useEffect(() => {
    if (open) {
      // Field shows the bare domain; the "https://" prefix is a fixed addon.
      const bareUrl = (entry?.serviceUrl ?? "").replace(/^https?:\/\//i, "");
      setServiceName(entry?.serviceName ?? "");
      setServiceUrl(bareUrl);
      setDebouncedUrl(bareUrl);
      setNameTouched(Boolean(entry?.serviceName));
      setEditingName(false);
      setAuthType(entry?.authType ?? "email");
      setIdentifier(entry?.identifier ?? "");
      setPassword(entry?.password ?? "");
      setNotes(entry?.notes ?? "");
      setHideIcon(entry?.hideIcon ?? false);
      setShowPassword(false);
      setError(null);
      setIconFailed(false);
    }
  }, [open, entry]);

  // Debounce the URL so the favicon isn't re-fetched (and flickering) on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedUrl(serviceUrl);
      setIconFailed(false);
    }, 400);
    return () => clearTimeout(t);
  }, [serviceUrl]);

  // Auto-fill the service name from the domain until the user edits it themselves.
  useEffect(() => {
    if (nameTouched) return;
    const name = serviceNameFromUrl(debouncedUrl);
    if (name) setServiceName(name);
  }, [debouncedUrl, nameTouched]);

  const iconSlot = (
    <span className="flex size-4 shrink-0 items-center justify-center">
      {faviconUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={faviconUrl}
          alt=""
          className="size-4"
          onError={() => setIconFailed(true)}
        />
      ) : serviceName.trim() ? (
        <span className="font-mono text-[11px] font-semibold leading-none text-muted-foreground">
          {serviceName.charAt(0).toUpperCase()}
        </span>
      ) : (
        <Globe className="size-4 text-muted-foreground" aria-hidden="true" />
      )}
    </span>
  );

  function startEditingName() {
    setEditingName(true);
    setNameTouched(true);
  }

  function stopEditingName() {
    setEditingName(false);
    setNameTouched(false);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const payload = {
        serviceName,
        serviceUrl: serviceUrl || undefined,
        authType,
        identifier,
        password,
        notes: notes || undefined,
        hideIcon,
      };
      const res = entry
        ? await updateEntry(entry.id, payload)
        : await createEntry(payload);
      if (res.error) {
        setError(res.error);
      } else {
        // No router.refresh(): the action already calls revalidatePath("/vault").
        toast.success(entry ? "Entry updated" : "Entry created");
        onOpenChange(false);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{entry ? "Edit entry" : "New entry"}</DialogTitle>
          <DialogDescription>
            {entry
              ? "Update your saved credentials."
              : "Save credentials for a new service."}
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 max-h-[80vh] overflow-y-auto overflow-x-hidden no-scrollbar"
        >
          <div className="space-y-2">
            <Label htmlFor="url">Website (optional)</Label>
            <InputGroup className="has-[[data-slot=input-group-control]:focus-visible]:ring-0 has-data-[slot=input-group-control]:bg-background has-[[data-slot=input-group-control]:focus-visible]:border-primary/50">
              <InputGroupAddon align="inline-start">
                <InputGroupText>https://</InputGroupText>
              </InputGroupAddon>
              <InputGroupInput
                id="url"
                inputMode="url"
                placeholder="github.com"
                autoFocus
                value={serviceUrl}
                // Strip any pasted scheme so it doesn't double the prefix.
                onChange={(e) =>
                  setServiceUrl(e.target.value.replace(/^https?:\/\//i, ""))
                }
              />
            </InputGroup>
          </div>

          <div className="space-y-2">
            <Label htmlFor="service">Service</Label>
            <InputGroup className="has-[[data-slot=input-group-control]:focus-visible]:ring-0 has-data-[slot=input-group-control]:bg-background has-[[data-slot=input-group-control]:focus-visible]:border-primary/50">
              <InputGroupAddon align="inline-start">{iconSlot}</InputGroupAddon>
              <InputGroupInput
                id="service"
                placeholder="GitHub, Gmail, etc."
                value={serviceName}
                onChange={(e) => {
                  setServiceName(e.target.value);
                  setNameTouched(true);
                }}
                required
                autoFocus
                disabled={!editingName}
              />

              <InputGroupAddon align="inline-end">
                {canFavicon && (
                  <InputGroupButton
                    onClick={() => setHideIcon((h) => !h)}
                    aria-label={hideIcon ? "Show icon" : "Hide icon"}
                    title={hideIcon ? "Show icon" : "Hide icon"}
                  >
                    {hideIcon ? (
                      <Eye aria-hidden="true" />
                    ) : (
                      <EyeOff aria-hidden="true" />
                    )}
                  </InputGroupButton>
                )}
                <InputGroupButton
                  onClick={editingName ? stopEditingName : startEditingName}
                >
                  {editingName ? <X /> : <Pencil />}
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </div>

          <div className="space-y-2">
            <Label>Login with</Label>
            <Tabs
              value={authType}
              onValueChange={(v) => v && setAuthType(v as AuthType)}
              className="space-y-2"
            >
              <TabsList className="w-full">
                <TabsTrigger value="email">Email</TabsTrigger>
                <TabsTrigger value="username">Username</TabsTrigger>
              </TabsList>
            </Tabs>
            <Input
              id="identifier"
              type={authType === "email" ? "email" : "text"}
              placeholder={
                authType === "email" ? "you@example.com" : "username"
              }
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
              autoComplete="off"
              className="focus-visible:ring-0 focus-visible:border-primary/50"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <div className="space-y-3">
              <div className="flex gap-2">
                <InputGroup className="has-[[data-slot=input-group-control]:focus-visible]:ring-0 has-data-[slot=input-group-control]:bg-background has-[[data-slot=input-group-control]:focus-visible]:border-primary/50">
                  <InputGroupInput
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="new-password"
                    className="pr-10 font-mono"
                  />
                  <InputGroupAddon align={"inline-end"}>
                    <InputGroupButton
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                    >
                      {showPassword ? (
                        <EyeOff aria-hidden="true" />
                      ) : (
                        <Eye aria-hidden="true" />
                      )}
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
                <PasswordGenerator onUse={(pw) => setPassword(pw)} />
              </div>
              <PasswordStrength strength={passwordStrength} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Textarea
              id="notes"
              placeholder="Encrypted notes, recovery codes, etc."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="overflow-y-auto no-scrollbar focus-visible:ring-0 focus-visible:border-primary/50"
            />
          </div>

          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending
                ? "Saving..."
                : entry
                  ? "Save changes"
                  : "Create entry"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
