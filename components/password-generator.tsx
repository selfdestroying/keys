"use client"

import { useCallback, useEffect, useState } from "react"
import { RefreshCw, Dices } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { generatePasswordAction } from "@/lib/actions"

type Props = {
  onUse: (password: string) => void
}

export function PasswordGenerator({ onUse }: Props) {
  const [open, setOpen] = useState(false)
  const [length, setLength] = useState(20)
  const [upper, setUpper] = useState(true)
  const [lower, setLower] = useState(true)
  const [numbers, setNumbers] = useState(true)
  const [symbols, setSymbols] = useState(true)
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(true)
  const [preview, setPreview] = useState("")

  const regenerate = useCallback(async () => {
    const pw = await generatePasswordAction({
      length,
      upper,
      lower,
      numbers,
      symbols,
      excludeAmbiguous,
    })
    setPreview(pw)
  }, [length, upper, lower, numbers, symbols, excludeAmbiguous])

  useEffect(() => {
    if (open) regenerate()
  }, [open, regenerate])

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Generate password"
          title="Generate password"
        >
          <Dices aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-4">
        <div className="space-y-4">
          <div className="space-y-2">
            <Label className="text-xs font-medium text-muted-foreground">Generated password</Label>
            <div className="flex items-center gap-2 rounded-md border bg-muted/30 p-2">
              <code className="flex-1 break-all font-mono text-sm">{preview || "—"}</code>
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
                <span className="font-mono text-sm font-medium tabular-nums">{length}</span>
              </div>
              <Slider
                id="pw-length"
                value={[length]}
                min={8}
                max={64}
                step={1}
                onValueChange={(v) => setLength(v[0])}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Toggle label="A-Z" checked={upper} onChange={setUpper} />
              <Toggle label="a-z" checked={lower} onChange={setLower} />
              <Toggle label="0-9" checked={numbers} onChange={setNumbers} />
              <Toggle label="!@#$" checked={symbols} onChange={setSymbols} />
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <Label htmlFor="pw-ambig" className="text-sm text-muted-foreground">
                Exclude ambiguous
              </Label>
              <Switch id="pw-ambig" checked={excludeAmbiguous} onCheckedChange={setExcludeAmbiguous} />
            </div>
          </div>

          <Button
            type="button"
            className="w-full"
            onClick={() => {
              if (preview) {
                onUse(preview)
                setOpen(false)
              }
            }}
            disabled={!preview}
          >
            Use this password
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`flex items-center justify-between rounded-md border px-3 py-2 font-mono text-xs transition-colors ${checked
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
  )
}
