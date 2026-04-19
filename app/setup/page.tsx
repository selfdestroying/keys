import { redirect } from "next/navigation"
import { getStatus } from "@/lib/actions"
import { SetupForm } from "@/components/setup-form"

export default async function SetupPage() {
  const status = await getStatus()
  if (status.state !== "uninitialized") {
    redirect(status.state === "unlocked" ? "/vault" : "/unlock")
  }
  return (
    <main className="flex min-h-dvh items-center justify-center px-6 py-12">
      <SetupForm />
    </main>
  )
}
