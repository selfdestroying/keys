import { getStatus } from "@/lib/vault-config";
import { Terminal } from "lucide-react";
import { redirect } from "next/navigation";

export default async function Page() {
  const status = await getStatus();

  if (status.state === "uninitialized") {
    return (
      <main className="flex min-h-dvh items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm space-y-8 text-center">
          <div className="flex flex-col items-center gap-3">
            <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
              <Terminal className="size-6 text-primary" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h1 className="text-2xl font-semibold tracking-tight">
                Vault not initialized
              </h1>
              <p className="text-sm text-muted-foreground text-pretty">
                Run the setup command in your terminal to get started.
              </p>
            </div>
          </div>
          <div className="rounded-lg border border-border bg-muted/30 p-4">
            <code className="text-sm font-mono text-foreground">
              npm run setup
            </code>
          </div>
        </div>
      </main>
    );
  }

  if (status.state === "cold" || status.state === "warm") redirect("/unlock");
  redirect("/vault");
}
