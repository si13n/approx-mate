import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import type { SQLInputValue } from "node:sqlite"
import { accountTokenHash, deleteVerificationLifetimeMs } from "./accountSessions"

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite")

export function createAccountTestDb() {
  const sqlite = new DatabaseSync(":memory:")
  for (const file of ["0001_accounts.sql", "0002_google_sign_in.sql", "0003_account_comparisons.sql", "0004_account_delete_verification.sql"]) {
    sqlite.exec(readFileSync(new URL(`../migrations/${file}`, import.meta.url), "utf8"))
  }

  return { sqlite, database: asAccountTestDatabase(sqlite) }
}

// Accept an opened backup as well as a fresh test database. Test-only adapter.
export function asAccountTestDatabase(sqlite: import("node:sqlite").DatabaseSync): D1Database {
  // Use SQLite for the same statements and transaction boundaries as the D1 handlers.
  return {
    prepare(query: string) {
      return {
        bind(...values: SQLInputValue[]) {
          const statement = sqlite.prepare(query)
          return {
            async first() { return statement.get(...values) ?? null },
            async all() { return { results: statement.all(...values) } },
            async run() { return statement.run(...values) },
          }
        },
      }
    },
    async batch(statements: D1PreparedStatement[]) {
      sqlite.exec("BEGIN")
      try {
        const results = []
        for (const statement of statements) results.push(await statement.run())
        sqlite.exec("COMMIT")
        return results
      } catch (error) {
        sqlite.exec("ROLLBACK")
        throw error
      }
    },
  } as unknown as D1Database
}

// Synthetic fixture only; provider-integrated tests exercise the real verification callback.
export async function seedDeleteVerification(sqlite: import("node:sqlite").DatabaseSync, cookie: string, now = Date.now()) {
  const token = cookie.split("=")[1]
  const hash = await accountTokenHash(token)
  sqlite.prepare(`INSERT INTO account_delete_verifications
    (session_hash, state_hash, code_verifier, nonce, expires_at, consumed, verified_auth_at)
    VALUES (?, ?, '', '', ?, 1, ?)`).run(hash, await accountTokenHash(crypto.randomUUID()), now + deleteVerificationLifetimeMs, now)
}
