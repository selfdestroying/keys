import { NextRequest } from "next/server";

// Proxies a site's favicon through our own server so the vault's domain list
// is never sent to a third party (Google/DDG). Only the site itself — which the
// user already visits — sees the request, and it comes from our server IP.

export function isPublicHostname(host: string): boolean {
  if (!host || host.length > 253) return false;
  if (host === "localhost" || host.endsWith(".localhost")) return false;
  // Reject raw IPs / private ranges outright; only real domain names allowed.
  // ponytail: no DNS-rebind protection; a hostname could still resolve to a
  // private IP. Add SSRF-hardened DNS resolution if this ever proxies untrusted input.
  if (/^[\d.]+$/.test(host) || host.includes(":")) return false;
  return /^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(host);
}

export async function GET(req: NextRequest) {
  const domain = req.nextUrl.searchParams.get("domain")?.toLowerCase() ?? "";
  if (!isPublicHostname(domain)) {
    return new Response(null, { status: 400 });
  }

  try {
    const res = await fetch(`https://${domain}/favicon.ico`, {
      signal: AbortSignal.timeout(5000),
      redirect: "follow",
    });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.startsWith("image/")) {
      return new Response(null, { status: 404 });
    }
    return new Response(res.body, {
      headers: {
        "content-type": type,
        // Cache a day at the edge/browser; favicons rarely change.
        "cache-control": "public, max-age=86400, immutable",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
