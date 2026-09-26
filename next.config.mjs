/** @type {import('next').NextConfig} */
const isProd = process.env.NODE_ENV === "production"

// Content-Security-Policy is set in proxy.ts (per-request nonce), not here.
const nextConfig = {
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["better-sqlite3"],
  async headers() {
    const headers = [
      {
        key: "X-Content-Type-Options",
        value: "nosniff",
      },
      {
        key: "Referrer-Policy",
        value: "no-referrer",
      },
      {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
      },
    ]

    if (isProd) {
      headers.push({
        key: "Strict-Transport-Security",
        value: "max-age=63072000; includeSubDomains; preload",
      })
    }

    return [
      {
        source: "/:path*",
        headers,
      },
    ]
  },
}

export default nextConfig
