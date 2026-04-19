import Database from "better-sqlite3"
import path from "node:path"
import fs from "node:fs"

const DATA_DIR = path.join(process.cwd(), "data")
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true })
}

const DB_PATH = path.join(DATA_DIR, "vault.db")

declare global {
  // eslint-disable-next-line no-var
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
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until INTEGER,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      service_name TEXT NOT NULL,
      service_url TEXT,
      auth_type TEXT NOT NULL CHECK (auth_type IN ('email','username')),
      identifier TEXT NOT NULL,
      password_ciphertext TEXT NOT NULL,
      password_iv TEXT NOT NULL,
      notes_ciphertext TEXT,
      notes_iv TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_entries_service ON entries(service_name);
  `)

  return db
}

export const db = globalThis.__vaultDb ?? createDb()
if (process.env.NODE_ENV !== "production") {
  globalThis.__vaultDb = db
}
