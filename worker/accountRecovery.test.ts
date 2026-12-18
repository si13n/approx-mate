import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { createHmac, randomBytes } from "node:crypto"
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
import { beginRecoveryMutation, latestRecoveryAnchor, publishRecoveryCheckpoint, reconcileFixtureEvidence, sealFixtureEvidence, type EvidenceAnchor, type SealedEvidence, type CleanCheckpoint, type DirtyCheckpoint } from "./accountRecoveryEvidence.test-support"

const { DatabaseSync: Sqlite, backup } = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite")
const origin = "https://recovery-fixture.example.com"
const issuer = "https://accounts.google.com"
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
  let evidence: SealedEvidence
  let oldEvidence: SealedEvidence
  let originalAuthority: CleanCheckpoint
  let dirtyAuthority: DirtyCheckpoint
  let anchor: EvidenceAnchor
  let key: Buffer
  let evidencePath: string
  const checkpoint = { target: "synthetic-recovery-db", sequence: 2 }

  let alice: Awaited<ReturnType<typeof signIn>>
  let bob: Awaited<ReturnType<typeof signIn>>
  let bobOther: Awaited<ReturnType<typeof signIn>>
  let aliceNew: Awaited<ReturnType<typeof signIn>>

  function reconcile(candidate: SealedEvidence = evidence, expected: EvidenceAnchor = anchor, secret = key) {
    reconcileFixtureEvidence(restored, candidate, expected, secret)
  }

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
    key = randomBytes(32)
    const initial = { ...checkpoint, sequence: 1, status: "dirty" } as const
    oldEvidence = sealFixtureEvidence(sqlite, initial, key)
    originalAuthority = publishRecoveryCheckpoint(initial, oldEvidence, key)
    dirtyAuthority = beginRecoveryMutation(originalAuthority)
    expect((await removeComparison(database, bob.cookie, "shared")).status).toBe(200)
    expect((await removeComparison(database, bob.cookie, "replaced")).status).toBe(200)
    await insertAccountComparison(database, bob.id, snapshot("replaced", "25000", 1000))
    await insertAccountComparison(database, bob.id, snapshot("new-after-backup"))
    expect((await staging.fetch(request("/api/account", alice.cookie, "DELETE", {
      Origin: origin, "X-ApproxMate-Confirm": "delete-account",
    }), env(database))).status).toBe(200)
    expect((await staging.fetch(request("/api/account/logout", bobOther.cookie, "POST", { Origin: origin }), env(database))).status).toBe(200)
    aliceNew = await signIn(database, "synthetic-alice")
    expect(aliceNew.id).not.toBe(alice.id)
    // Capture current commitments while the synthetic source is frozen. The
    // external authority is modeled by a separate checkpoint anchor, not the file.
    evidence = sealFixtureEvidence(sqlite, dirtyAuthority, key)
    anchor = latestRecoveryAnchor(publishRecoveryCheckpoint(dirtyAuthority, evidence, key))
    evidencePath = join(directory, "current-evidence.json")
    writeFileSync(evidencePath, JSON.stringify(evidence), { mode: 0o600 })
    evidence = JSON.parse(readFileSync(evidencePath, "utf8"))
  })

  afterEach(() => {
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

    reconcile()
    reconcile() // Retry is idempotent.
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
    expect(JSON.parse(readFileSync(evidencePath, "utf8"))).toEqual(evidence)
    expect(count(live.sqlite, "account_comparisons")).toBe(3)
  })

  it("fails closed when the current source or restored schema is incomplete or unknown", () => {
    const incomplete = new Sqlite(":memory:")
    try {
      incomplete.exec("CREATE TABLE accounts (id TEXT PRIMARY KEY, issuer TEXT, subject TEXT)")
      expect(() => sealFixtureEvidence(incomplete, checkpoint, key)).toThrow("Unsupported recovery schema")
      restored.exec("CREATE TABLE unknown_private_data (value TEXT)")
      expect(() => reconcile()).toThrow("Unsupported recovery schema")
    } finally { incomplete.close() }
    expect(count(restored, "accounts")).toBe(2)
    expect(count(restored, "account_comparisons")).toBe(4)
    expect(count(restored, "account_sessions")).toBe(3)
    expect(count(restored, "account_oauth_transactions")).toBe(1)
    expect(count(restored, "account_delete_verifications")).toBe(2)
  })

  it("contains no raw account, comparison, or credential data in the independent inventory", () => {
    const serialized = readFileSync(evidencePath, "utf8")
    for (const value of ["synthetic-alice", "synthetic-bob", issuer, alice.id, bob.id, '"amount":"20000"', '"amount":"25000"',
      "new-after-backup", "synthetic-state", "synthetic-verifier", alice.cookie, bob.cookie]) {
      expect(serialized).not.toContain(value)
    }
    const body = JSON.parse(evidence.payload)
    expect(body.accounts).toHaveLength(2)
    expect(body.comparisons).toHaveLength(3)
    expect([...body.accounts, ...body.comparisons].every((tag: string) => /^[a-f0-9]{64}$/.test(tag))).toBe(true)
  })

  it("rejects absent, altered, older, same-sequence substituted, wrong-target or wrong-key evidence before mutation", () => {
    expect(() => reconcileFixtureEvidence(restored, undefined, anchor, key)).toThrow("Independent latest recovery evidence required")
    expect(() => reconcileFixtureEvidence(restored, evidence, undefined, key)).toThrow("Independent latest recovery evidence required")
    const modified = JSON.parse(evidence.payload)
    modified.comparisons.pop()
    expect(() => reconcile({ ...evidence, payload: JSON.stringify(modified) })).toThrow("authentication")
    expect(() => reconcile(oldEvidence)).toThrow("authentication")
    expect(() => reconcile(evidence, { ...anchor, target: "other-db" })).toThrow("checkpoint")
    expect(() => reconcile(evidence, { ...anchor, sequence: 3 })).toThrow("checkpoint")
    const substitute = sealFixtureEvidence(restored, checkpoint, key)
    expect(() => reconcile(substitute)).toThrow("authentication")
    expect(() => reconcile(evidence, anchor, randomBytes(32))).toThrow("authentication")
    expect(count(restored, "accounts")).toBe(2)
    expect(count(restored, "account_comparisons")).toBe(4)
    expect(count(restored, "account_sessions")).toBe(3)
    expect(count(restored, "account_oauth_transactions")).toBe(1)
    expect(count(restored, "account_delete_verifications")).toBe(2)
  })

  it("rejects malformed or unsupported evidence even when its envelope is authenticated", () => {
    const valid = JSON.parse(evidence.payload)
    for (const body of [
      { ...valid, version: 2 },
      { ...valid, accounts: [...valid.accounts, valid.accounts[0]] },
      { ...valid, comparisons: ["raw-private-data"] },
      { ...valid, unexpected: true },
    ]) {
      const payload = JSON.stringify(body)
      const mac = createHmac("sha256", key).update("approxmate/recovery/v1/manifest").update("\0").update(payload).digest("hex")
      expect(() => reconcile({ payload, mac }, { ...anchor, mac })).toThrow("format")
    }
    expect(count(restored, "accounts")).toBe(2)
    expect(count(restored, "account_comparisons")).toBe(4)
  })

  it("allows an authenticated complete empty inventory without resurrecting any data", () => {
    const next = beginRecoveryMutation(publishRecoveryCheckpoint(dirtyAuthority, evidence, key))
    live.sqlite.exec("DELETE FROM accounts")
    const empty = sealFixtureEvidence(live.sqlite, next, key)
    reconcile(empty, latestRecoveryAnchor(publishRecoveryCheckpoint(next, empty, key)))
    for (const table of ["accounts", "account_comparisons", "account_sessions", "account_oauth_transactions", "account_delete_verifications"]) {
      expect(count(restored, table)).toBe(0)
    }
  })

  it("does not reuse a clean checkpoint after the external authority marks a mutation dirty", () => {
    expect(latestRecoveryAnchor(originalAuthority).mac).toBe(oldEvidence.mac)
    expect(dirtyAuthority.sequence).toBe(originalAuthority.sequence + 1)
    expect(() => latestRecoveryAnchor(undefined)).toThrow("keep storage offline")
    expect(() => latestRecoveryAnchor(dirtyAuthority)).toThrow("keep storage offline")
    expect(() => publishRecoveryCheckpoint(dirtyAuthority, oldEvidence, key)).toThrow("checkpoint")
    const current = publishRecoveryCheckpoint(dirtyAuthority, evidence, key)
    expect(latestRecoveryAnchor(current)).toEqual(anchor)
    // An interruption before publication leaves the authoritative state dirty;
    // a valid previous signature is never sufficient to reopen.
    expect(() => latestRecoveryAnchor(beginRecoveryMutation(current))).toThrow("keep storage offline")
  })

  it("rolls back when a trigger silently changes an expected retained row", () => {
    restored.exec(`CREATE TRIGGER mutate_keep AFTER DELETE ON account_comparisons WHEN OLD.id = 'shared'
      BEGIN UPDATE account_comparisons SET saved_at = saved_at + 1 WHERE id = 'keep'; END`)
    expect(() => reconcile()).toThrow("inventory mismatch")
    expect(count(restored, "accounts")).toBe(2)
    expect(count(restored, "account_comparisons")).toBe(4)
    expect(count(restored, "account_sessions")).toBe(3)
    expect(restored.prepare("SELECT saved_at FROM account_comparisons WHERE id = 'keep'").get()?.saved_at).toBe(1000)
  })

  it("rolls back a partial failure", () => {
    restored.exec("CREATE TRIGGER fail_revoke BEFORE DELETE ON account_oauth_transactions BEGIN SELECT RAISE(ABORT, 'fixture failure'); END")
    expect(() => reconcile()).toThrow("fixture failure")
    expect(count(restored, "accounts")).toBe(2)
    expect(count(restored, "account_comparisons")).toBe(4)
    expect(count(restored, "account_sessions")).toBe(3)
    expect(count(restored, "account_oauth_transactions")).toBe(1)
    expect(count(restored, "account_delete_verifications")).toBe(2)
    restored.exec("DROP TRIGGER fail_revoke")
    reconcile()
    expect(count(restored, "account_comparisons")).toBe(1)
    expect(count(restored, "account_sessions")).toBe(0)
    expect(count(restored, "account_oauth_transactions")).toBe(0)
    expect(count(restored, "account_delete_verifications")).toBe(0)
  })
})
