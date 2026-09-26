import { MasterPasswordForm } from "@/components/master-password-form";
import { UnlockForm } from "@/components/unlock-form";
import { getStatus } from "@/lib/vault-config";
import { redirect } from "next/navigation";

export default async function UnlockPage() {
  const status = await getStatus();
  if (status.state === "uninitialized") redirect("/");
  if (status.state === "unlocked") redirect("/vault");

  return (
    <main className="flex min-h-dvh items-center justify-center px-6 py-12">
      {status.state === "cold" ? (
        <MasterPasswordForm />
      ) : (
        <UnlockForm
          initialLockedUntil={status.lockedUntil}
          initialAttempts={status.failedAttempts}
        />
      )}
    </main>
  );
}
