import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { emptyOffer } from "../src/lib/compareDrafts"
import {
  deleteAccountComparison, insertAccountComparison, listAccountComparisons, readAccountComparison,
} from "./accountComparisons"
import { createAccountTestDb } from "./accountTestDb"

const alice = "account-a"
const bob = "account-b"
let fixture: ReturnType<typeof createAccountTestDb>

function snapshot(id: string, savedAt = 1_000) {
  return {
    id, savedAt, name: "Older comparison",
    offers: {
      A: { ...emptyOffer("B2B"), amount: "20000" },
      B: { ...emptyOffer("UoP"), amount: "18000" },
    },
  }
}

beforeEach(() => {
  fixture = createAccountTestDb()
  const insertAccount = fixture.sqlite.prepare("INSERT INTO accounts (id, issuer, subject) VALUES (?, ?, ?)")
  insertAccount.run(alice, "https://accounts.google.com", "subject-a")
  insertAccount.run(bob, "https://accounts.google.com", "subject-b")
})

afterEach(() => fixture.sqlite.close())

describe("account comparison storage", () => {
  it("round-trips only saved comparison fields and orders the list deterministically", async () => {
    const { database, sqlite } = fixture
    const older = snapshot("first")
    const newer = snapshot("second", 2_000)
    const tied = snapshot("third", 2_000)
    const input = {
      ...older, accountId: bob, taxProfile: { private: true },
      offers: { ...older.offers, A: { ...older.offers.A, retiredField: true } },
    }
    expect(await insertAccountComparison(database, alice, input)).toBe("created")
    expect(await insertAccountComparison(database, alice, tied)).toBe("created")
    expect(await insertAccountComparison(database, alice, newer)).toBe("created")
    expect(await readAccountComparison(database, alice, older.id)).toEqual(older)
    expect(await listAccountComparisons(database, alice, 20)).toEqual([newer, tied, older])
    const row = sqlite.prepare("SELECT snapshot FROM account_comparisons WHERE account_id = ? AND id = ?").get(alice, older.id)
    expect(typeof row?.snapshot).toBe("string")
    expect(JSON.parse(String(row?.snapshot))).toEqual({ offers: older.offers, name: older.name })
  })

  it("keeps the first copy on retry and isolates shared IDs, reads and deletes", async () => {
    const { database } = fixture
    const a = snapshot("duplicate")
    const b = { ...a, name: "Bob's comparison" }
    const [first, retry] = await Promise.all([
      insertAccountComparison(database, alice, a),
      insertAccountComparison(database, alice, { ...a, name: "Retry" }),
    ])
    expect([first, retry]).toEqual(["created", "existing"])
    expect(await readAccountComparison(database, alice, a.id)).toEqual(a)
    expect(await readAccountComparison(database, bob, a.id)).toBeUndefined()
    expect(await deleteAccountComparison(database, bob, a.id)).toBe(false)
    expect(await insertAccountComparison(database, bob, b)).toBe("created")
    expect(await listAccountComparisons(database, bob, 20)).toEqual([b])
    expect(await deleteAccountComparison(database, bob, a.id)).toBe(true)
    expect(await listAccountComparisons(database, bob, 20)).toEqual([])
    expect(await listAccountComparisons(database, alice, 20)).toEqual([a])
  })

  it("rejects invalid snapshots and oversized input before writing", async () => {
    const { database } = fixture
    const entry = snapshot("valid")
    for (const value of [
      { ...entry, id: "../invalid" },
      { ...entry, savedAt: -1 },
      { ...entry, name: 3 },
      { ...entry, offers: { ...entry.offers, A: { ...entry.offers.A, unbilledDays: "500" } } },
      { ...entry, offers: { ...entry.offers, A: { ...entry.offers.A, amount: "0".repeat(4096) + "1" } } },
    ]) {
      expect(await insertAccountComparison(database, alice, value)).toBe("invalid")
    }
    expect(await listAccountComparisons(database, alice, 20)).toEqual([])
  })

  it("requires an existing account and cascades deletion for that account only", async () => {
    const { database, sqlite } = fixture
    const entry = snapshot("source-id")
    await expect(insertAccountComparison(database, "missing-account", entry)).rejects.toThrow(/FOREIGN KEY/)
    await insertAccountComparison(database, alice, entry)
    await insertAccountComparison(database, bob, entry)
    sqlite.prepare("DELETE FROM accounts WHERE id = ?").run(alice)
    expect(await listAccountComparisons(database, alice, 20)).toEqual([])
    expect(await listAccountComparisons(database, bob, 20)).toEqual([entry])
  })
})
