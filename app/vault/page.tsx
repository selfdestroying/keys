import { redirect } from "next/navigation"
import { getStatus, listEntries } from "@/lib/actions"
import { VaultClient } from "@/components/vault-client"

export const dynamic = "force-dynamic"

export default async function VaultPage() {
  const status = await getStatus()
  if (status.state === "uninitialized") redirect("/setup")
  if (status.state === "locked") redirect("/unlock")

  const entries = await listEntries()
  return (
    <main className="min-h-dvh bg-background">
      <VaultClient entries={entries} />
    </main>
  )
}
