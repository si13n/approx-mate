// Test-only recovery reference. No Worker route, remote binding, or production command
// imports this module. The caller must independently establish the write barrier,
// current source completeness, and authoritative latest checkpoint.
import { createHmac, timingSafeEqual } from "node:crypto"
import type { DatabaseSync } from "node:sqlite"

type Checkpoint = { target: string; sequence: number }
export type EvidenceAnchor = Checkpoint & { mac: string }
export type SealedEvidence = { payload: string; mac: string }
export type DirtyCheckpoint = Checkpoint & { status: "dirty" }
export type CleanCheckpoint = EvidenceAnchor & { status: "clean" }
export type RecoveryAuthorityState = DirtyCheckpoint | CleanCheckpoint
type Inventory = Checkpoint & {
  version: 1
  accounts: string[]
  comparisons: string[]
}
const digestPattern = /^[a-f0-9]{64}$/
const targetPattern = /^[A-Za-z0-9_-]{1,128}$/
const schema = {
  accounts: ["id", "issuer", "subject"],
  account_comparisons: ["account_id", "id", "saved_at", "snapshot"],
  account_sessions: ["token_hash", "account_id", "expires_at"],
  account_oauth_transactions: ["state_hash", "code_verifier", "nonce", "expires_at"],
  account_delete_verifications: ["session_hash", "state_hash", "code_verifier", "nonce", "expires_at", "consumed", "verified_auth_at"],
} as const

function assertSchema(db: DatabaseSync) {
  const tables = db.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT GLOB 'sqlite_*' ORDER BY name").all().map(row => row.name)
  if (JSON.stringify(tables) !== JSON.stringify(Object.keys(schema).sort())) throw new Error("Unsupported recovery schema")
  for (const [table, columns] of Object.entries(schema)) {
    const actual = db.prepare(`PRAGMA table_info(${table})`).all().map(row => row.name)
    if (JSON.stringify(actual) !== JSON.stringify(columns)) throw new Error("Unsupported recovery schema")
  }
  if (db.prepare("PRAGMA foreign_keys").get()?.foreign_keys !== 1 ||
      db.prepare("PRAGMA integrity_check").get()?.integrity_check !== "ok" ||
      db.prepare("PRAGMA foreign_key_check").all().length !== 0) {
    throw new Error("Unusable recovery database")
  }
}

function validCheckpoint(value: Checkpoint) {
  return typeof value.target === "string" && targetPattern.test(value.target) &&
    Number.isSafeInteger(value.sequence) && value.sequence > 0
}

function mac(key: Buffer, domain: string, value: string) {
  if (key.length !== 32) throw new Error("Recovery key must be 32 bytes")
  return createHmac("sha256", key).update(domain).update("\0").update(value).digest("hex")
}

function matchesMac(first: string, second: string) {
  return digestPattern.test(first) && digestPattern.test(second) &&
    timingSafeEqual(Buffer.from(first, "hex"), Buffer.from(second, "hex"))
}

function accountTag(key: Buffer, target: string, row: Record<string, unknown>) {
  if (typeof row.id !== "string" || typeof row.issuer !== "string" || typeof row.subject !== "string") {
    throw new Error("Invalid account row")
  }
  return mac(key, "approxmate/recovery/v1/account", JSON.stringify([target, row.id, row.issuer, row.subject]))
}

function comparisonTag(key: Buffer, target: string, row: Record<string, unknown>) {
  if (typeof row.account_id !== "string" || typeof row.id !== "string" ||
      typeof row.saved_at !== "number" || !Number.isSafeInteger(row.saved_at) || row.saved_at < 0 ||
      typeof row.snapshot !== "string") {
    throw new Error("Invalid comparison row")
  }
  return mac(key, "approxmate/recovery/v1/comparison", JSON.stringify([target, row.account_id, row.id, row.saved_at, row.snapshot]))
}

function accountRows(db: DatabaseSync) {
  return db.prepare("SELECT id, issuer, subject FROM accounts").all()
}

function comparisonRows(db: DatabaseSync) {
  return db.prepare("SELECT account_id, id, saved_at, snapshot FROM account_comparisons").all()
}

function inventory(db: DatabaseSync, checkpoint: Checkpoint, key: Buffer): Inventory {
  return {
    version: 1, target: checkpoint.target, sequence: checkpoint.sequence,
    accounts: accountRows(db).map(row => accountTag(key, checkpoint.target, row)).sort(),
    comparisons: comparisonRows(db).map(row => comparisonTag(key, checkpoint.target, row)).sort(),
  }
}

// Only call on the independently trusted current source, not a restored database.
// The read transaction gives a consistent pair of inventories in this SQLite fixture;
// it does not establish that the source is authoritative or the service is frozen.
export function sealFixtureEvidence(current: DatabaseSync, checkpoint: Checkpoint, key: Buffer): SealedEvidence {
  if (!validCheckpoint(checkpoint)) throw new Error("Invalid recovery checkpoint")
  current.exec("BEGIN")
  try {
    assertSchema(current)
    const payload = JSON.stringify(inventory(current, checkpoint, key))
    const result = { payload, mac: mac(key, "approxmate/recovery/v1/manifest", payload) }
    current.exec("COMMIT")
    return result
  } catch (error) {
    current.exec("ROLLBACK")
    throw error
  }
}

function isDigestList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry, index) =>
    typeof entry === "string" && digestPattern.test(entry) && (index === 0 || value[index - 1] < entry))
}

function verifyEvidence(evidence: SealedEvidence | undefined, anchor: EvidenceAnchor | undefined, key: Buffer): Inventory {
  if (!evidence || !anchor || !validCheckpoint(anchor)) throw new Error("Independent latest recovery evidence required")
  // The trusted anchor must be read from a separate authority, never derived from
  // the supplied file. Binding the exact MAC rejects equally numbered substitutes.
  if (typeof evidence.payload !== "string" || typeof evidence.mac !== "string" ||
      !matchesMac(evidence.mac, anchor.mac) ||
      !matchesMac(evidence.mac, mac(key, "approxmate/recovery/v1/manifest", evidence.payload))) {
    throw new Error("Invalid recovery evidence authentication")
  }
  const parsed = JSON.parse(evidence.payload) as Partial<Inventory> | null
  if (!parsed || parsed.version !== 1 || parsed.target !== anchor.target || parsed.sequence !== anchor.sequence ||
      !isDigestList(parsed.accounts) || !isDigestList(parsed.comparisons) ||
      Object.keys(parsed).sort().join(",") !== "accounts,comparisons,sequence,target,version") {
    throw new Error("Invalid recovery evidence checkpoint or format")
  }
  return parsed as Inventory
}

// Reference state transitions for an independently persisted authority. Production
// requires durable compare-and-swap and exclusive mutation fencing; these pure
// transitions alone do not supply either. Persist dirty BEFORE allowing a D1 write.
export function beginRecoveryMutation(state: CleanCheckpoint): DirtyCheckpoint {
  if (state.status !== "clean" || !validCheckpoint(state) || !Number.isSafeInteger(state.sequence + 1)) {
    throw new Error("Cannot advance recovery checkpoint")
  }
  return { target: state.target, sequence: state.sequence + 1, status: "dirty" }
}

// Only the fenced writer can publish after capturing the current authoritative
// inventory. In this reference the caller models that trust separately.
export function publishRecoveryCheckpoint(state: DirtyCheckpoint, evidence: SealedEvidence, key: Buffer): CleanCheckpoint {
  if (state.status !== "dirty") throw new Error("Expected dirty recovery checkpoint")
  const anchor = { target: state.target, sequence: state.sequence, mac: evidence.mac }
  verifyEvidence(evidence, anchor, key)
  return { ...anchor, status: "clean" }
}

export function latestRecoveryAnchor(state: RecoveryAuthorityState | undefined): EvidenceAnchor {
  if (!state || state.status !== "clean" || !validCheckpoint(state) || !digestPattern.test(state.mac)) {
    throw new Error("Recovery checkpoint incomplete; keep storage offline")
  }
  return { target: state.target, sequence: state.sequence, mac: state.mac }
}

// Offline, synthetic-only reconciliation. Match exact current row commitments,
// never copy data from the evidence. Clear all credentials; verify expected final
// inventory before commit. No mutation occurs for unauthenticated evidence.
export function reconcileFixtureEvidence(
  restored: DatabaseSync, evidence: SealedEvidence | undefined, anchor: EvidenceAnchor | undefined, key: Buffer,
) {
  const verified = verifyEvidence(evidence, anchor, key)
  const keepAccounts = new Set(verified.accounts)
  const keepComparisons = new Set(verified.comparisons)
  restored.exec("BEGIN IMMEDIATE")
  try {
    assertSchema(restored)
    const accounts = accountRows(restored)
    const comparisons = comparisonRows(restored)
    const retainedIds = new Set(accounts.filter(row => keepAccounts.has(accountTag(key, verified.target, row))).map(row => row.id))
    const expectedAccounts = accounts.filter(row => retainedIds.has(row.id)).map(row => accountTag(key, verified.target, row)).sort()
    const expectedComparisons = comparisons.filter(row => retainedIds.has(row.account_id) &&
      keepComparisons.has(comparisonTag(key, verified.target, row))).map(row => comparisonTag(key, verified.target, row)).sort()

    for (const row of accounts) {
      if (!retainedIds.has(row.id)) restored.prepare("DELETE FROM accounts WHERE id = ?").run(row.id as string)
    }
    for (const row of comparisons) {
      if (!retainedIds.has(row.account_id) || !keepComparisons.has(comparisonTag(key, verified.target, row))) {
        restored.prepare("DELETE FROM account_comparisons WHERE account_id = ? AND id = ?").run(row.account_id as string, row.id as string)
      }
    }
    restored.exec("DELETE FROM account_sessions; DELETE FROM account_oauth_transactions")
    assertSchema(restored)
    for (const table of ["account_sessions", "account_oauth_transactions", "account_delete_verifications"]) {
      if (restored.prepare(`SELECT count(*) AS total FROM ${table}`).get()?.total !== 0) throw new Error("Recovery credential revocation failed")
    }
    const final = inventory(restored, verified, key)
    if (JSON.stringify(final.accounts) !== JSON.stringify(expectedAccounts) ||
        JSON.stringify(final.comparisons) !== JSON.stringify(expectedComparisons)) {
      throw new Error("Recovery inventory mismatch")
    }
    restored.exec("COMMIT")
  } catch (error) {
    restored.exec("ROLLBACK")
    throw error
  }
}
