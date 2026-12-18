import { mkdtempSync, rmSync } from "node:fs"
import { createRequire } from "node:module"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { DatabaseSync } from "node:sqlite"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { emptyOffer } from "../src/lib/compareDrafts"
import { insertAccountComparison } from "./accountComparisons"
import { createAccountSession, getSessionAccountId } from "./accountSessions"
import staging from "./accountStaging"
import { asAccountTestDatabase, createAccountTestDb, seedDeleteVerification } from "./accountTestDb"

const { DatabaseSync: Sqlite, backup } = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite")
const origin = "https://recovery-fixture.example.com"
const issuer = "https://accounts.google.com"
const accountColumns = "id, issuer, subject"
const comparisonColumns = "account_id, id, saved_at, snapshot"

function assertIntegrity(db: DatabaseSync) {
  if (db.prepare("PRAGMA integrity_check").get()?.integrity_check !== "ok" ||
      db.prepare("PRAGMA foreign_key_check").all().length !== 0) {
    throw new Error("Unusable recovery database")
  }
}

// Test-only reference procedure. A complete, independently trusted post-deletion source
// is a precondition, not something SQLite integrity checks can establish.
function reconcileFixture(restored: DatabaseSync, verifiedCurrent?: DatabaseSync) {
  if (!verifiedCurrent || verifiedCurrent === restored) throw new Error("Independent current evidence required")
  assertIntegrity(verifiedCurrent)
  assertIntegrity(restored)
  const currentAccounts = new Set(verifiedCurrent.prepare(`SELECT ${accountColumns} FROM accounts`).all().map(row => JSON.stringify(row)))
  const currentComparisons = new Set(verifiedCurrent.prepare(`SELECT ${comparisonColumns} FROM account_comparisons`).all().map(row => JSON.stringify(row)))

  restored.exec("BEGIN")
  try {
    for (const row of restored.prepare(`SELECT ${accountColumns} FROM accounts`).all()) {
      if (!currentAccounts.has(JSON.stringify(row))) {
        restored.prepare("DELETE FROM accounts WHERE id = ?").run(row.id)
      }
    }
    for (const row of restored.prepare(`SELECT ${comparisonColumns} FROM account_comparisons`).all()) {
      if (!currentComparisons.has(JSON.stringify(row))) {
        restored.prepare("DELETE FROM account_comparisons WHERE account_id = ? AND id = ?").run(row.account_id, row.id)
      }
    }
    // Even sessions belonging to retained accounts might have been revoked since the backup.
    restored.exec("DELETE FROM account_sessions; DELETE FROM account_oauth_transactions")
    assertIntegrity(restored)
    restored.exec("COMMIT")
  } catch (error) {
    restored.exec("ROLLBACK")
    throw error
  }
}

function request(path: string, cookie?: string, method = "GET", headers: HeadersInit = {}) {
  const requestHeaders = new Headers(headers)
  if (cookie) requestHeaders.set("Cookie", cookie)
  return new Request(origin + path, { method, headers: requestHeaders })
}

function env(database: D1Database) {
  return { ACCOUNT_DB: database, ACCOUNT_ORIGIN: origin, ACCOUNT_DELETE: "1", ACCOUNT_COMPARISONS_READ: "1", ACCOUNT_COMPARISONS_DELETE: "1" }
}

async function signIn(database: D1Database, subject: string) {
  const cookie = (await createAccountSession(request("/"), database, { issuer, subject })).split(";")[0]
  return { cookie, id: (await getSessionAccountId(request("/", cookie), database))! }
}

function snapshot(id: string, amount = "20000", savedAt = 1000) {
  return { id, savedAt, offers: { A: { ...emptyOffer("B2B"), amount }, B: { ...emptyOffer("UoP"), amount: "18000" } } }
}

function removeComparison(database: D1Database, cookie: string, id: string) {
  return staging.fetch(request("/api/account/comparisons?id=" + id, cookie, "DELETE", { Origin: origin }), env(database))
}

function count(db: DatabaseSync, table: string) {
  return db.prepare(`SELECT count(*) AS count FROM ${table}`).get()?.count
}

describe("offline account recovery rehearsal (synthetic SQLite)", () => {
  let directory: string
  let live: ReturnType<typeof createAccountTestDb>
  let restored: DatabaseSync
  let evidence: DatabaseSync
  let alice: Awaited<ReturnType<typeof signIn>>
  let bob: Awaited<ReturnType<typeof signIn>>
  let bobOther: Awaited<ReturnType<typeof signIn>>
  let aliceNew: Awaited<ReturnType<typeof signIn>>

  beforeEach(async () => {
    directory = mkdtempSync(join(tmpdir(), "approxmate-recovery-test-"))
    live = createAccountTestDb()
    const { database, sqlite } = live
    alice = await signIn(database, "synthetic-alice")
    bob = await signIn(database, "synthetic-bob")
    bobOther = await signIn(database, "synthetic-bob")
    await seedDeleteVerification(sqlite, alice.cookie)
    await seedDeleteVerification(sqlite, bob.cookie)
    await insertAccountComparison(database, alice.id, snapshot("shared"))
    await insertAccountComparison(database, bob.id, snapshot("shared"))
    await insertAccountComparison(database, bob.id, snapshot("keep"))
    await insertAccountComparison(database, bob.id, snapshot("replaced"))
    sqlite.prepare("INSERT INTO account_oauth_transactions (state_hash, code_verifier, nonce, expires_at) VALUES (?, ?, ?, ?)")
      .run("synthetic-state", "synthetic-verifier", "synthetic-nonce", Date.now() + 300_000)

    // Capture a real SQLite backup file before the deletion requests.
    const previousPath = join(directory, "before.sqlite")
    await backup(sqlite, previousPath)
    restored = new Sqlite(previousPath)
    expect((await removeComparison(database, bob.cookie, "shared")).status).toBe(200)
    expect((await removeComparison(database, bob.cookie, "replaced")).status).toBe(200)
    await insertAccountComparison(database, bob.id, snapshot("replaced", "25000", 2000))
    await insertAccountComparison(database, bob.id, snapshot("new-after-backup"))
    expect((await staging.fetch(request("/api/account", alice.cookie, "DELETE", {
      Origin: origin, "X-ApproxMate-Confirm": "delete-account",
    }), env(database))).status).toBe(200)
    expect((await staging.fetch(request("/api/account/logout", bobOther.cookie, "POST", { Origin: origin }), env(database))).status).toBe(200)
    aliceNew = await signIn(database, "synthetic-alice")
    expect(aliceNew.id).not.toBe(alice.id)
    // An independently captured, read-only snapshot of the known current state.
    // In a real incident its completeness and provenance must be verified outside the restore.
    const evidencePath = join(directory, "current.sqlite")
    await backup(sqlite, evidencePath)
    evidence = new Sqlite(evidencePath, { readOnly: true })
  })

  afterEach(() => {
    evidence?.close()
    restored?.close()
    live?.sqlite.close()
    if (directory) rmSync(directory, { recursive: true, force: true })
  })

  it("demonstrates resurrection risk, then retains only exact current rows and invalidates every restored credential", async () => {
    const database = asAccountTestDatabase(restored)
    expect(count(restored, "accounts")).toBe(2)
    expect(count(restored, "account_comparisons")).toBe(4)
    // Only call these handlers in the isolated test. A real restored DB must stay inaccessible.
    expect((await staging.fetch(request("/api/account/comparisons?id=shared", alice.cookie), env(database))).status).toBe(200)
    expect((await staging.fetch(request("/api/account/comparisons?id=shared", bob.cookie), env(database))).status).toBe(200)
    expect(await getSessionAccountId(request("/", bobOther.cookie), database)).toBe(bob.id)

    reconcileFixture(restored, evidence)
    reconcileFixture(restored, evidence) // Retry is idempotent.
    expect(count(restored, "accounts")).toBe(1)
    expect(count(restored, "account_comparisons")).toBe(1)
    expect(count(restored, "account_sessions")).toBe(0)
    expect(count(restored, "account_oauth_transactions")).toBe(0)
    expect(count(restored, "account_delete_verifications")).toBe(0)
    for (const cookie of [alice.cookie, bob.cookie, bobOther.cookie, aliceNew.cookie]) {
      expect(await getSessionAccountId(request("/", cookie), database)).toBeUndefined()
      expect((await staging.fetch(request("/api/account/comparisons/export", cookie), env(database))).status).toBe(401)
    }

    const freshBob = await signIn(database, "synthetic-bob")
    expect(freshBob.id).toBe(bob.id)
    const list = await staging.fetch(request("/api/account/comparisons", freshBob.cookie), env(database))
    expect(await list.json()).toEqual({ comparisons: [snapshot("keep")], nextCursor: null })
    for (const id of ["shared", "replaced", "new-after-backup"]) {
      expect((await staging.fetch(request("/api/account/comparisons?id=" + id, freshBob.cookie), env(database))).status).toBe(404)
    }
    const download = await staging.fetch(request("/api/account/comparisons/export", freshBob.cookie), env(database))
    expect(await download.json()).toEqual({ version: 1, comparisons: [snapshot("keep")] })
    const freshAlice = await signIn(database, "synthetic-alice")
    expect(freshAlice.id).not.toBe(alice.id)
    expect(await (await staging.fetch(request("/api/account/comparisons", freshAlice.cookie), env(database))).json())
      .toEqual({ comparisons: [], nextCursor: null })
    // The independently captured evidence and current database were not mutated.
    expect(count(evidence, "account_comparisons")).toBe(3)
    expect(count(live.sqlite, "account_comparisons")).toBe(3)
  })

  it("fails closed if the independent source cannot supply the comparison inventory", () => {
    const incomplete = new Sqlite(":memory:")
    try {
      incomplete.exec("CREATE TABLE accounts (id TEXT PRIMARY KEY, issuer TEXT, subject TEXT)")
      expect(() => reconcileFixture(restored, incomplete)).toThrow()
      expect(count(restored, "accounts")).toBe(2)
      expect(count(restored, "account_comparisons")).toBe(4)
      expect(count(restored, "account_sessions")).toBe(3)
      expect(count(restored, "account_oauth_transactions")).toBe(1)
    expect(count(restored, "account_delete_verifications")).toBe(2)
    } finally {
      incomplete.close()
    }
  })

  it("refuses reconciliation without independent evidence and rolls back a partial failure", () => {
    expect(() => reconcileFixture(restored)).toThrow("Independent current evidence required")
    expect(() => reconcileFixture(restored, restored)).toThrow("Independent current evidence required")
    expect(count(restored, "accounts")).toBe(2)
    expect(count(restored, "account_comparisons")).toBe(4)
    restored.exec("CREATE TRIGGER fail_revoke BEFORE DELETE ON account_oauth_transactions BEGIN SELECT RAISE(ABORT, 'fixture failure'); END")
    expect(() => reconcileFixture(restored, evidence)).toThrow("fixture failure")
    expect(count(restored, "accounts")).toBe(2)
    expect(count(restored, "account_comparisons")).toBe(4)
    expect(count(restored, "account_sessions")).toBe(3)
    expect(count(restored, "account_oauth_transactions")).toBe(1)
    expect(count(restored, "account_delete_verifications")).toBe(2)
    restored.exec("DROP TRIGGER fail_revoke")
    reconcileFixture(restored, evidence)
    expect(count(restored, "account_comparisons")).toBe(1)
    expect(count(restored, "account_sessions")).toBe(0)
    expect(count(restored, "account_oauth_transactions")).toBe(0)
    expect(count(restored, "account_delete_verifications")).toBe(0)
  })
})
