import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "data");
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, "vault.db");

// The DB holds the wrapped master key, salts and PIN hash — enough for an
// offline brute-force if another local user can read it. Lock it down to the
// owner. No-op on Windows (chmod only toggles the read-only bit there); on such
// hosts the data dir must live in the user's private profile.
function restrictPermissions(): void {
  try {
    fs.chmodSync(DATA_DIR, 0o700);
    if (fs.existsSync(DB_PATH)) fs.chmodSync(DB_PATH, 0o600);
  } catch {
    // Best-effort — never block startup on a permission tweak.
  }
}

declare global {
  var __vaultDb: Database.Database | undefined;
}

function createDb() {
  const db = new Database(DB_PATH);
  restrictPermissions();
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  db.exec(`
    CREATE TABLE IF NOT EXISTS vault_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),

      -- PIN (online verification only, NOT used for encryption)
      pin_hash TEXT NOT NULL,
      pin_salt TEXT NOT NULL,
      pin_kdf_n INTEGER NOT NULL,
      pin_kdf_r INTEGER NOT NULL,
      pin_kdf_p INTEGER NOT NULL,
      pin_kdf_keylen INTEGER NOT NULL,
      pin_kdf_maxmem INTEGER NOT NULL,

      -- Master password KDF params (used to derive KEK)
      mp_kdf_n INTEGER NOT NULL,
      mp_kdf_r INTEGER NOT NULL,
      mp_kdf_p INTEGER NOT NULL,
      mp_kdf_keylen INTEGER NOT NULL,
      mp_kdf_maxmem INTEGER NOT NULL,

      -- Wrapped master key (encrypted with KEK derived from master password)
      kek_salt TEXT NOT NULL,
      wrapped_master_key TEXT NOT NULL,
      wrapped_master_key_iv TEXT NOT NULL,

      vault_version INTEGER NOT NULL,
      cipher_alg TEXT NOT NULL,
      kdf_name TEXT NOT NULL,
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until INTEGER,
      logo_icon TEXT NOT NULL DEFAULT 'shield-check',
      vault_name TEXT NOT NULL DEFAULT 'Vault',
      theme_preset TEXT NOT NULL DEFAULT 'default',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      payload_ciphertext TEXT NOT NULL,
      payload_iv TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);

  return db;
}

export const db = globalThis.__vaultDb ?? createDb();
if (process.env.NODE_ENV !== "production") {
  globalThis.__vaultDb = db;
}
