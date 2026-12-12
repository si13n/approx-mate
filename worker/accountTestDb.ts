import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import type { SQLInputValue } from "node:sqlite"

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite")

export function createAccountTestDb() {
  const sqlite = new DatabaseSync(":memory:")
  for (const file of ["0001_accounts.sql", "0002_google_sign_in.sql", "0003_account_comparisons.sql"]) {
    sqlite.exec(readFileSync(new URL(`../migrations/${file}`, import.meta.url), "utf8"))
  }

  // Use SQLite for the same statements and transaction boundaries as the D1 handlers.
  const database = {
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

  return { sqlite, database }
}
