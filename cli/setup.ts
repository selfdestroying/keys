import { confirm, input, password } from "@inquirer/prompts";
import Database from "better-sqlite3";
import chalk from "chalk";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ora from "ora";
import { PIN_LENGTH, PIN_REGEX } from "../lib/auth-policy.js";
import { evaluatePassword } from "../lib/password-strength.js";
import {
  deriveKEK,
  generateMasterKey,
  generateSalt,
  hashPin,
  MASTER_PASSWORD_KDF_PARAMS,
  PIN_KDF_PARAMS,
  wrapMasterKey,
} from "../lib/crypto.js";

const CIPHER_ALG = "AES-256-GCM";
const KDF_NAME = "scrypt";
const VAULT_VERSION = 1;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT, "data");
const DB_PATH = path.join(DATA_DIR, "vault.db");
const ENV_PATH = path.join(ROOT, ".env");

// ── helpers ──────────────────────────────────────────────────────────────────

function banner() {
  console.log();
  console.log(
    chalk.bold.cyan(
      [
        "  ╔═══════════════════════════════════════╗",
        "  ║                                       ║",
        "  ║        🔐  Keys Vault Setup           ║",
        "  ║                                       ║",
        "  ╚═══════════════════════════════════════╝",
      ].join("\n"),
    ),
  );
  console.log();
  console.log(
    chalk.dim("  Self-hosted password manager · first-time configuration\n"),
  );
}

function isVaultInitialized(): boolean {
  if (!fs.existsSync(DB_PATH)) return false;
  try {
    const db = new Database(DB_PATH, { readonly: true });
    const row = db.prepare("SELECT id FROM vault_config WHERE id = 1").get();
    db.close();
    return !!row;
  } catch {
    return false;
  }
}

function writeEnv(port: string, hostname: string) {
  // No NODE_ENV: Next ignores it from .env, and `next start` sets it anyway.
  const lines = [`PORT=${port}`, `HOSTNAME=${hostname}`];
  fs.writeFileSync(ENV_PATH, lines.join("\n") + "\n", "utf-8");
}

// ── main ─────────────────────────────────────────────────────────────────────

async function main() {
  banner();

  // ── check existing vault ────────────────────────────────────────────────
  if (isVaultInitialized()) {
    console.log(chalk.yellow("  ⚠  Vault is already initialized.\n"));
    const proceed = await confirm({
      message:
        "Re-running setup will NOT overwrite the existing vault. Continue to update .env only?",
      default: false,
    });
    if (!proceed) {
      console.log(chalk.dim("\n  Aborted.\n"));
      process.exit(0);
    }

    // env-only flow
    console.log();
    const port = await input({
      message: "Port",
      default: "3000",
      validate: (v) =>
        (/^\d{1,5}$/.test(v) && +v > 0 && +v < 65536) ||
        "Enter a valid port (1-65535)",
    });
    const hostname = await input({
      message: "Hostname",
      default: "0.0.0.0",
    });

    writeEnv(port, hostname);
    console.log(chalk.green("\n  ✔ .env updated\n"));
    console.log(chalk.dim("  Next steps:"));
    console.log(chalk.white("  npm run build"));
    console.log(chalk.white("  npm start\n"));
    process.exit(0);
  }

  // ── server config ───────────────────────────────────────────────────────
  console.log(chalk.bold("  Server configuration\n"));

  const port = await input({
    message: "Port",
    default: "3000",
    validate: (v) =>
      (/^\d{1,5}$/.test(v) && +v > 0 && +v < 65536) ||
      "Enter a valid port (1-65535)",
  });

  const hostname = await input({
    message: "Hostname (0.0.0.0 = all interfaces)",
    default: "0.0.0.0",
  });

  // ── .env ────────────────────────────────────────────────────────────────
  if (fs.existsSync(ENV_PATH)) {
    const overwrite = await confirm({
      message: ".env already exists. Overwrite?",
      default: true,
    });
    if (overwrite) {
      writeEnv(port, hostname);
    }
  } else {
    writeEnv(port, hostname);
  }

  // ── master password ─────────────────────────────────────────────────────
  console.log(chalk.bold("\n  Vault credentials\n"));

  let masterPwd = "";
  while (true) {
    masterPwd = await password({
      message: "Master password (the root of your vault — use a passphrase)",
      mask: "•",
      // The master password is the only thing standing between an attacker with
      // the DB file and every stored secret. Reject anything below "Fair".
      validate: (v) => {
        if (v.length < 8) return "Must be at least 8 characters";
        const { level, suggestion } = evaluatePassword(v);
        return level >= 2 || `Too weak. ${suggestion}`;
      },
    });

    const confirmMp = await password({
      message: "Confirm master password",
      mask: "•",
    });

    if (masterPwd === confirmMp) break;
    console.log(chalk.red("  Passwords don't match. Try again.\n"));
  }

  // ── PIN ─────────────────────────────────────────────────────────────────
  let pin = "";
  while (true) {
    pin = await password({
      message: `PIN (${PIN_LENGTH} digits)`,
      mask: "•",
      validate: (v) => PIN_REGEX.test(v) || `PIN must be ${PIN_LENGTH} digits`,
    });

    const confirmPn = await password({
      message: "Confirm PIN",
      mask: "•",
    });

    if (pin === confirmPn) break;
    console.log(chalk.red("  PINs don't match. Try again.\n"));
  }

  // ── initialize vault ────────────────────────────────────────────────────
  console.log();
  const spinner = ora({
    text: "Initializing vault...",
    color: "cyan",
  }).start();

  try {
    // Imported lazily: lib/db creates data/vault.db and applies the schema at
    // module load, which must not happen before the prompts above complete.
    const { db } = await import("../lib/db.js");

    const masterKey = generateMasterKey();
    const kekSalt = generateSalt();
    const kek = await deriveKEK(masterPwd, kekSalt, MASTER_PASSWORD_KDF_PARAMS);
    const wrapped = wrapMasterKey(masterKey, kek);

    const pinSalt = generateSalt();
    const pinHash = await hashPin(pin, pinSalt, PIN_KDF_PARAMS);

    // logo_icon, vault_name and theme_preset are omitted — the schema's column
    // defaults supply them.
    db.prepare(
      `INSERT INTO vault_config (
         id, pin_hash, pin_salt,
         pin_kdf_n, pin_kdf_r, pin_kdf_p, pin_kdf_keylen, pin_kdf_maxmem,
         mp_kdf_n, mp_kdf_r, mp_kdf_p, mp_kdf_keylen, mp_kdf_maxmem,
         kek_salt, wrapped_master_key, wrapped_master_key_iv,
         vault_version, cipher_alg, kdf_name,
         failed_attempts, locked_until, created_at
       )
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?)`,
    ).run(
      pinHash,
      pinSalt,
      PIN_KDF_PARAMS.N,
      PIN_KDF_PARAMS.r,
      PIN_KDF_PARAMS.p,
      PIN_KDF_PARAMS.keylen,
      PIN_KDF_PARAMS.maxmem,
      MASTER_PASSWORD_KDF_PARAMS.N,
      MASTER_PASSWORD_KDF_PARAMS.r,
      MASTER_PASSWORD_KDF_PARAMS.p,
      MASTER_PASSWORD_KDF_PARAMS.keylen,
      MASTER_PASSWORD_KDF_PARAMS.maxmem,
      kekSalt,
      wrapped.ciphertext,
      wrapped.iv,
      VAULT_VERSION,
      CIPHER_ALG,
      KDF_NAME,
      Date.now(),
    );

    db.close();

    spinner.succeed(chalk.green("Vault initialized successfully!"));
  } catch (err) {
    spinner.fail(chalk.red("Failed to initialize vault"));
    console.error(err);
    process.exit(1);
  }

  // ── done ────────────────────────────────────────────────────────────────
  console.log();
  console.log(chalk.green.bold("  ✔ Setup complete!\n"));
  console.log(chalk.dim("  Next steps:\n"));
  console.log(
    chalk.white(
      `    1. ${chalk.bold("npm run build")}   — build the application`,
    ),
  );
  console.log(
    chalk.white(`    2. ${chalk.bold("npm start")}       — start the server\n`),
  );
  console.log(
    chalk.dim(
      `  The vault will be available at ${chalk.cyan(`http://localhost:${port}`)}\n`,
    ),
  );
}

main().catch((err) => {
  if (err.name === "ExitPromptError") {
    console.log(chalk.dim("\n  Aborted.\n"));
    process.exit(0);
  }
  console.error(chalk.red("\n  Unexpected error:"), err);
  process.exit(1);
});
