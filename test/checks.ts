/**
 * Assert-based checks. No framework — run with `npm test` (npx tsx test/checks.ts).
 */
import assert from "node:assert/strict";
import { isPublicHostname } from "../app/api/favicon/route";
import { computeLockout } from "../lib/auth-policy";
import { generatePassword } from "../lib/password-generator";
import { getHostname, serviceNameFromUrl } from "../lib/utils";

const SECOND = 1000;
const MINUTE = 60 * SECOND;

// ── computeLockout: thresholds at 3 / 5 / 7 / 10 ────────────────────────────

const lockoutCases: [attempts: number, expectedMs: number | null][] = [
  [0, null],
  [2, null],
  [3, 30 * SECOND],
  [4, 30 * SECOND],
  [5, 5 * MINUTE],
  [6, 5 * MINUTE],
  [7, 15 * MINUTE],
  [9, 15 * MINUTE],
  [10, 60 * MINUTE],
  [99, 60 * MINUTE],
];

for (const [attempts, expectedMs] of lockoutCases) {
  const lockedUntil = computeLockout(attempts);
  if (expectedMs === null) {
    assert.equal(lockedUntil, null, `${attempts} attempts must not lock`);
    continue;
  }
  assert.ok(lockedUntil !== null, `${attempts} attempts must lock`);
  const actualMs = lockedUntil - Date.now();
  assert.ok(
    Math.abs(actualMs - expectedMs) < SECOND,
    `${attempts} attempts: expected ~${expectedMs}ms lockout, got ${actualMs}ms`,
  );
}

// ── generatePassword: honours length and the selected character sets ────────

const allOff = {
  upper: false,
  lower: false,
  numbers: false,
  symbols: false,
  excludeAmbiguous: false,
};

// Each run is random, so sample repeatedly rather than trusting one draw.
for (let i = 0; i < 200; i++) {
  const digitsOnly = generatePassword({
    ...allOff,
    length: 24,
    numbers: true,
  });
  assert.match(digitsOnly, /^\d{24}$/, `numbers-only: got "${digitsOnly}"`);

  const upperOnly = generatePassword({
    ...allOff,
    length: 16,
    upper: true,
  });
  assert.match(upperOnly, /^[A-Z]{16}$/, `upper-only: got "${upperOnly}"`);

  const noSymbols = generatePassword({
    ...allOff,
    length: 32,
    upper: true,
    lower: true,
    numbers: true,
  });
  assert.match(noSymbols, /^[A-Za-z0-9]{32}$/, `no symbols: got "${noSymbols}"`);

  const unambiguous = generatePassword({
    length: 40,
    upper: true,
    lower: true,
    numbers: true,
    symbols: true,
    excludeAmbiguous: true,
  });
  assert.equal(unambiguous.length, 40);
  assert.doesNotMatch(
    unambiguous,
    /[0O1lI|`]/,
    `ambiguous chars leaked: "${unambiguous}"`,
  );

  // Every selected group must actually appear.
  const all = generatePassword({
    length: 20,
    upper: true,
    lower: true,
    numbers: true,
    symbols: true,
    excludeAmbiguous: false,
  });
  assert.equal(all.length, 20);
  assert.match(all, /[A-Z]/, `missing upper: "${all}"`);
  assert.match(all, /[a-z]/, `missing lower: "${all}"`);
  assert.match(all, /[0-9]/, `missing number: "${all}"`);
  assert.match(all, /[!@#$%^&*()\-_=+[\]{};:,.<>?/~]/, `missing symbol: "${all}"`);
}

// Length below the number of selected groups grows to fit one char per group.
const tooShort = generatePassword({
  length: 2,
  upper: true,
  lower: true,
  numbers: true,
  symbols: true,
  excludeAmbiguous: false,
});
assert.equal(tooShort.length, 4, "length must grow to cover every group");

// ── isPublicHostname: favicon proxy SSRF guard ──────────────────────────────

for (const good of ["github.com", "www.gmail.com", "sub.example.co.uk"]) {
  assert.ok(isPublicHostname(good), `${good} should be allowed`);
}
for (const bad of [
  "",
  "localhost",
  "app.localhost",
  "127.0.0.1",
  "192.168.1.1",
  "10.0.0.5",
  "[::1]",
  "example.com:8080",
  "no-tld",
]) {
  assert.ok(!isPublicHostname(bad), `${bad} must be rejected`);
}

// ── serviceNameFromUrl: domain → display name ───────────────────────────────

const nameCases: [url: string, expected: string][] = [
  ["https://github.com", "Github"],
  ["https://www.gmail.com", "Gmail"],
  ["https://mail.google.com/mail/u/0", "Google"],
  ["http://localhost:3000", "Localhost"],
  ["youtube.com", "Youtube"], // bare domain, no scheme
  ["www.youtube.com", "Youtube"],
  ["привет.рф", "Привет"], // IDN must stay readable, not punycode
  ["not a url", ""],
  ["", ""],
];
for (const [url, expected] of nameCases) {
  assert.equal(serviceNameFromUrl(url), expected, `name from ${url}`);
}

// ── getHostname: tolerates a missing scheme ─────────────────────────────────

assert.equal(getHostname("youtube.com"), "youtube.com");
assert.equal(getHostname("https://www.youtube.com/watch?v=x"), "www.youtube.com");
assert.equal(getHostname(""), "");
assert.equal(getHostname("not a url"), "");

console.log("All checks passed.");
