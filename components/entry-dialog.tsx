"use client"

import { useEffect, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Eye, EyeOff } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "sonner"
import { createEntry, updateEntry } from "@/lib/actions"
import type { AuthType, VaultEntryDetail } from "@/lib/types"
import { PasswordGenerator } from "./password-generator"
import { Tabs, TabsContent } from "@radix-ui/react-tabs"
import { TabsList, TabsTrigger } from "./ui/tabs"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "./ui/input-group"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  entry: VaultEntryDetail | null
}

export function EntryDialog({ open, onOpenChange, entry }: Props) {
  const router = useRouter()
  const [serviceName, setServiceName] = useState("")
  const [serviceUrl, setServiceUrl] = useState("")
  const [authType, setAuthType] = useState<AuthType>("email")
  const [identifier, setIdentifier] = useState("")
  const [password, setPassword] = useState("")
  const [notes, setNotes] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    if (open) {
      setServiceName(entry?.serviceName ?? "")
      setServiceUrl(entry?.serviceUrl ?? "")
      setAuthType(entry?.authType ?? "email")
      setIdentifier(entry?.identifier ?? "")
      setPassword(entry?.password ?? "")
      setNotes(entry?.notes ?? "")
      setShowPassword(false)
      setError(null)
    }
  }, [open, entry])

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const payload = {
        serviceName,
        serviceUrl: serviceUrl || undefined,
        authType,
        identifier,
        password,
        notes: notes || undefined,
      }
      const res = entry ? await updateEntry(entry.id, payload) : await createEntry(payload)
      if (res.error) {
        setError(res.error)
      } else {
        toast.success(entry ? "Entry updated" : "Entry created")
        onOpenChange(false)
        router.refresh()
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{entry ? "Edit entry" : "New entry"}</DialogTitle>
          <DialogDescription>
            {entry ? "Update your saved credentials." : "Save credentials for a new service."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 max-h-[80vh] overflow-y-auto no-scrollbar">
          <div className="space-y-2">
            <Label htmlFor="service">Service</Label>
            <Input
              id="service"
              placeholder="GitHub, Gmail, etc."
              value={serviceName}
              onChange={(e) => setServiceName(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="url">Website (optional)</Label>
            <Input
              id="url"
              type="url"
              placeholder="https://github.com"
              value={serviceUrl}
              onChange={(e) => setServiceUrl(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label>Login with</Label>
            <Tabs
              value={authType}
              onValueChange={(v) => v && setAuthType(v as AuthType)}
              className="space-y-2"
            >
              <TabsList
                className="w-full"

              >
                <TabsTrigger value="email">Email</TabsTrigger>
                <TabsTrigger value="username">Username</TabsTrigger>
              </TabsList>
              <TabsContent value="email">
                <Input
                  id="identifier"
                  type={authType === "email" ? "email" : "text"}
                  placeholder={authType === "email" ? "you@example.com" : "username"}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                  autoComplete="off"
                />
              </TabsContent>
              <TabsContent value="username">
                <Input
                  id="identifier"
                  type={authType === "email" ? "email" : "text"}
                  placeholder={authType === "email" ? "you@example.com" : "username"}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                  autoComplete="off"
                />
              </TabsContent>
            </Tabs>
          </div>


          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <div className="flex gap-2">
              <InputGroup>
                <InputGroupInput
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="new-password"
                  className="pr-10 font-mono"
                />
                <InputGroupAddon align={'inline-end'}>
                  <InputGroupButton
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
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
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Textarea
              id="notes"
              placeholder="Encrypted notes, recovery codes, etc."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="overflow-y-auto no-scrollbar"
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
              {isPending ? "Saving..." : entry ? "Save changes" : "Create entry"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
