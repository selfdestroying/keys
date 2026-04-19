import { redirect } from "next/navigation"
import { getStatus } from "@/lib/actions"
import { UnlockForm } from "@/components/unlock-form"

export default async function UnlockPage() {
  const status = await getStatus()
  if (status.state === "uninitialized") redirect("/setup")
  if (status.state === "unlocked") redirect("/vault")

  return (
    <main className="flex min-h-dvh items-center justify-center px-6 py-12">
      <UnlockForm
        initialLockedUntil={status.lockedUntil}
        initialAttempts={status.failedAttempts}
      />
    </main>
  )
}
