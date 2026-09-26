import { NextResponse, type NextRequest } from "next/server";

// CSP lives here, not in next.config.mjs, so a fresh nonce can be minted per
// request. In production script-src carries only the nonce + strict-dynamic —
// no 'unsafe-inline', no 'unsafe-eval'. Next reads the nonce back from the
// request's CSP header and stamps it onto its own bootstrap scripts.
// Dev keeps a relaxed policy because HMR needs eval and inline.
export function proxy(request: NextRequest) {
  const isProd = process.env.NODE_ENV === "production";
  const nonce = crypto.randomUUID().replace(/-/g, "");

  const csp = [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    // Style nonces are impractical with the framework's injected styles; inline
    // style injection is a far lower risk than script injection.
    "style-src 'self' 'unsafe-inline'",
    isProd
      ? `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`
      : "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    isProd ? "connect-src 'self'" : "connect-src 'self' ws: http: https:",
    isProd ? "upgrade-insecure-requests" : "",
  ]
    .filter(Boolean)
    .join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("content-security-policy", csp);
  return response;
}

export const config = {
  // Skip static assets and image optimizer — they need no nonce and run hot.
  matcher: [
    {
      source:
        "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico)$).*)",
    },
  ],
};
