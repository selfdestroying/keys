import Database from "better-sqlite3"
import path from "node:path"
import fs from "node:fs"

const DATA_DIR = path.join(process.cwd(), "data")
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true })
}

const DB_PATH = path.join(DATA_DIR, "vault.db")

declare global {
  var __vaultDb: Database.Database | undefined
}

function createDb() {
  const db = new Database(DB_PATH)
  db.pragma("journal_mode = WAL")
  db.pragma("foreign_keys = ON")

  db.exec(`
    CREATE TABLE IF NOT EXISTS vault_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      pin_hash TEXT NOT NULL,
      pin_salt TEXT NOT NULL,
      key_salt TEXT NOT NULL,
      kdf_n INTEGER NOT NULL,
      kdf_r INTEGER NOT NULL,
      kdf_p INTEGER NOT NULL,
      kdf_keylen INTEGER NOT NULL,
      kdf_maxmem INTEGER NOT NULL,
      vault_version INTEGER NOT NULL,
      cipher_alg TEXT NOT NULL,
      kdf_name TEXT NOT NULL,
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until INTEGER,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      payload_ciphertext TEXT NOT NULL,
      payload_iv TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `)

  return db
}

export const db = globalThis.__vaultDb ?? createDb()
if (process.env.NODE_ENV !== "production") {
  globalThis.__vaultDb = db
}
