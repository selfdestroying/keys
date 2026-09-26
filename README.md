# Keys Vault

A minimal, self-hosted password manager. Next.js + better-sqlite3, one SQLite
file, no external services.

## Getting started

```bash
npm install
npm run setup    # asks for port/hostname, master password and PIN
npm run build
npm start
```

`npm run setup` creates `data/vault.db` and `.env`. Both stay on your machine
and are gitignored.

## How it works

A random 256-bit master key encrypts every entry with AES-256-GCM. That key is
never stored in the clear: it is wrapped with a KEK derived from your **master
password** via scrypt, and only the wrapped form is written to the database.

The **PIN is a second factor, not a key** — it encrypts nothing. It re-verifies
you while the master key is already cached in memory, so the strength of the
vault rests on the master password.

- Master password unlocks a cold vault (after any server restart).
- PIN unlocks a warm vault (key already in memory).
- Wrong attempts trigger a progressive lockout (30s → 5m → 15m → 1h), applied to
  both the PIN and the master password.
- Sessions idle out after 15 minutes; a full logout drops the cached key.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and serve |
| `npm test` | Assert-based checks (`test/checks.ts`) |
| `npm run lint` | ESLint |

## Serving over the network

Setup defaults to `0.0.0.0`, reachable from your LAN. The session cookie is
marked `Secure` only when the request actually arrives over HTTPS, so plain
`http://192.168.x.x:3000` works — put it behind a TLS-terminating proxy
(forwarding `X-Forwarded-Proto`) if you want transport encryption.
