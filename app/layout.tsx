import { Toaster } from "@/components/ui/sonner";
import { PixelBackground } from "@/components/unlumen-ui/pixel";
import type { Metadata, Viewport } from "next";
import "../styles/globals.css";

export const metadata: Metadata = {
  title: "Vault — Self-hosted password manager",
  description:
    "A minimal, self-hosted password vault protected by a 6-12 digit PIN.",
  generator: "v0.app",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
  width: "device-width",
  initialScale: 1,
  userScalable: true,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="font-sans">
      <body className="font-sans antialiased">
        <PixelBackground
          gap={25}
          speed={35}
          lightColors="oklch(0.488 0.243 264.376 / 0.5)"
        >
          {children}
        </PixelBackground>
        <Toaster position="bottom-center" />
      </body>
    </html>
  );
}
