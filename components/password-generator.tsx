"use client";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { useIsMobile } from "@/components/ui/use-mobile";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { generatePassword } from "@/lib/password-generator";
import { Dices, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

type Props = {
  onUse: (password: string) => void;
};

export function PasswordGenerator({ onUse }: Props) {
  const [open, setOpen] = useState(false);
  const [length, setLength] = useState(20);
  const [upper, setUpper] = useState(true);
  const [lower, setLower] = useState(true);
  const [numbers, setNumbers] = useState(true);
  const [symbols, setSymbols] = useState(true);
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(true);
  const [preview, setPreview] = useState("");
  const isMobile = useIsMobile();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setPreview("");
    }
  }

  const regenerate = useCallback(() => {
    setPreview(
      generatePassword({
        length,
        upper,
        lower,
        numbers,
        symbols,
        excludeAmbiguous,
      }),
    );
  }, [excludeAmbiguous, length, lower, numbers, symbols, upper]);

  useEffect(() => {
    if (open) regenerate();
  }, [open, regenerate]);

  const triggerButton = (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label="Generate password"
      title="Generate password"
    />
  );

  const body = (
    <div className="space-y-4">
          <div className="space-y-2">
            <Label className="text-xs font-medium text-muted-foreground">
              Generated password
            </Label>
            <div className="flex items-center gap-2 rounded-md border bg-muted/30 p-2">
              <code className="flex-1 break-all font-mono text-sm">
                {preview || "—"}
              </code>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7 shrink-0"
                onClick={regenerate}
                aria-label="Regenerate"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>

          <div className="space-y-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="pw-length" className="text-sm">
                  Length
                </Label>
                <span className="font-mono text-sm font-medium tabular-nums">
                  {length}
                </span>
              </div>
              <Slider
                id="pw-length"
                value={[length]}
                min={8}
                max={64}
                step={1}
                onValueChange={(v) => setLength(Array.isArray(v) ? v[0] : v)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Toggle label="A-Z" checked={upper} onChange={setUpper} />
              <Toggle label="a-z" checked={lower} onChange={setLower} />
              <Toggle label="0-9" checked={numbers} onChange={setNumbers} />
              <Toggle label="!@#$" checked={symbols} onChange={setSymbols} />
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <Label
                htmlFor="pw-ambig"
                className="text-sm text-muted-foreground"
              >
                Exclude ambiguous
              </Label>
              <Switch
                id="pw-ambig"
                checked={excludeAmbiguous}
                onCheckedChange={setExcludeAmbiguous}
              />
            </div>
          </div>

          <Button
            type="button"
            className="w-full"
            onClick={() => {
              if (preview) {
                onUse(preview);
                setOpen(false);
              }
            }}
            disabled={!preview}
          >
            Use this password
          </Button>
    </div>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={handleOpenChange} showSwipeHandle>
        <DrawerTrigger render={triggerButton}>
          <Dices aria-hidden="true" />
        </DrawerTrigger>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Generate password</DrawerTitle>
          </DrawerHeader>
          <div className="overflow-y-auto p-4 pb-6">{body}</div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger render={triggerButton}>
        <Dices aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-4">
        {body}
      </PopoverContent>
    </Popover>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`flex items-center justify-between rounded-md border px-3 py-2 font-mono text-xs transition-colors ${
        checked
          ? "border-primary bg-primary/5 text-foreground"
          : "border-border bg-transparent text-muted-foreground hover:bg-muted/50"
      }`}
      aria-pressed={checked}
    >
      <span>{label}</span>
      <span
        className={`size-2 rounded-full ${checked ? "bg-primary" : "bg-muted-foreground/30"}`}
        aria-hidden="true"
      />
    </button>
  );
}
