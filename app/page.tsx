import { redirect } from "next/navigation"
import { getStatus } from "@/lib/actions"

export default async function Page() {
  const status = await getStatus()
  if (status.state === "uninitialized") redirect("/setup")
  if (status.state === "locked") redirect("/unlock")
  redirect("/vault")
}
