import { VaultClient } from "@/components/vault-client";
import { listEntries } from "@/lib/actions";
import { getStatus, getVaultPreferences } from "@/lib/vault-config";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function VaultPage() {
  const status = await getStatus();
  if (status.state === "uninitialized") redirect("/");
  if (status.state === "cold" || status.state === "warm") redirect("/unlock");

  const { entries, corrupted } = await listEntries();
  const preferences = getVaultPreferences();
  return (
    <main className="min-h-dvh bg-transparent">
      <VaultClient
        entries={entries}
        corrupted={corrupted}
        initialLogoIcon={preferences.logoIcon}
        initialVaultName={preferences.vaultName}
        initialThemePreset={preferences.themePreset}
      />
    </main>
  );
}
