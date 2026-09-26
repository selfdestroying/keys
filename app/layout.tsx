import { Toaster } from "@/components/ui/sonner";
import { getVaultPreferences } from "@/lib/vault-config";
import { ThemeProvider } from "@/lib/theme-provider";
import { getVaultThemePreset } from "@/lib/vault-theme";
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "../styles/globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

// Nonce-based CSP (see proxy.ts) requires per-request rendering: a statically
// prerendered page can't carry a fresh nonce, so its scripts would be blocked
// by 'strict-dynamic'. Every route here is auth-gated and cheap anyway.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Vault — Self-hosted password manager",
  description:
    "A minimal, self-hosted password vault encrypted with your master password.",
};

export async function generateViewport(): Promise<Viewport> {
  const preferences = getVaultPreferences();
  const preset = getVaultThemePreset(preferences.themePreset);

  return {
    themeColor: [
      { media: "(prefers-color-scheme: light)", color: preset.themeColor.light },
      { media: "(prefers-color-scheme: dark)", color: preset.themeColor.dark },
    ],
    width: "device-width",
    initialScale: 1,
    userScalable: true,
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const preferences = getVaultPreferences();
  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-vault-theme={preferences.themePreset}
      className={`${inter.variable} thin-scrollbar`}
    >
      <body className={`${inter.variable} font-sans antialiased`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          <Toaster position="bottom-center" />
        </ThemeProvider>
      </body>
    </html>
  );
}
