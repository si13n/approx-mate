import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { emptyOffer } from "../src/lib/compareDrafts"
import { accountComparisonsPath } from "./accountComparisonReads"
import { insertAccountComparison } from "./accountComparisons"
import { accountTokenHash } from "./accountSessions"
import staging from "./accountStaging"
import { createAccountTestDb } from "./accountTestDb"

const origin = "https://staging.example.com"
const aliceToken = "a".repeat(43)
const bobToken = "b".repeat(43)
const expiredToken = "c".repeat(43)
let fixture: ReturnType<typeof createAccountTestDb>

function snapshot(id: string, savedAt = 1_000, name = "Synthetic snapshot") {
  return {
    id, savedAt, name,
    offers: {
      A: { ...emptyOffer("B2B"), amount: "20000" },
      B: { ...emptyOffer("UoP"), amount: "18000" },
    },
  }
}

function request(path: string, token?: string, method = "GET") {
  const headers = new Headers({ Origin: origin })
  if (token) headers.set("Cookie", `__Host-approxmate-session=${token}`)
  return new Request(origin + path, { method, headers })
}

function enabled() {
  return { ACCOUNT_DB: fixture.database, ACCOUNT_COMPARISONS_READ: "1" }
}

function read(query = "", token?: string, method = "GET") {
  return staging.fetch(request(accountComparisonsPath + query, token, method), enabled())
}

beforeEach(async () => {
  fixture = createAccountTestDb()
  const { sqlite } = fixture
  const account = sqlite.prepare("INSERT INTO accounts (id, issuer, subject) VALUES (?, ?, ?)")
  account.run("alice", "https://accounts.google.com", "fixture-a")
  account.run("bob", "https://accounts.google.com", "fixture-b")
  const session = sqlite.prepare("INSERT INTO account_sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)")
  session.run(await accountTokenHash(aliceToken), "alice", Date.now() + 60_000)
  session.run(await accountTokenHash(bobToken), "bob", Date.now() + 60_000)
  session.run(await accountTokenHash(expiredToken), "alice", Date.now() - 1)
})

afterEach(() => fixture.sqlite.close())

describe("private comparison reads", () => {
  it("keeps the endpoint off with no database or without the explicit read flag", async () => {
    for (const env of [{}, { ACCOUNT_DB: fixture.database }]) {
      const response = await staging.fetch(request(accountComparisonsPath, aliceToken), env)
      expect(response.status).toBe(503)
      expect(await response.json()).toEqual({ status: "unavailable" })
      expect(response.headers.get("Cache-Control")).toBe("private, no-store")
    }
  })

  it("uses each request's session for both list and detail and keeps responses out of caches", async () => {
    const alice = snapshot("shared-id", 1_000, "Alice")
    const bob = snapshot("shared-id", 1_000, "Bob")
    await insertAccountComparison(fixture.database, "alice", alice)
    await insertAccountComparison(fixture.database, "bob", bob)
    await insertAccountComparison(fixture.database, "bob", snapshot("bob-only"))
    const list = await read("?accountId=bob", aliceToken)
    expect(await list.json()).toEqual({ comparisons: [alice], nextCursor: null })
    expect(list.headers.get("Cache-Control")).toBe("private, no-store")
    expect(list.headers.get("Vary")).toBe("Cookie")
    const query = "?id=shared-id"
    expect(await (await read(query, aliceToken)).json()).toEqual({ comparison: alice })
    expect(await (await read(query, bobToken)).json()).toEqual({ comparison: bob })
    const missing = await read("?id=bob-only", aliceToken)
    expect(missing.status).toBe(404)
    expect(await missing.json()).toEqual({ status: "not-found" })
  })

  it("bounds pages and preserves timestamp and ID ordering across equal timestamps", async () => {
    const ids = Array.from({ length: 22 }, (_, i) => `ref-${String(i).padStart(2, "0")}`)
    for (const id of [...ids].reverse()) await insertAccountComparison(fixture.database, "alice", snapshot(id))
    await insertAccountComparison(fixture.database, "alice", snapshot("old", 50))
    await insertAccountComparison(fixture.database, "bob", snapshot("ref-20", 500))
    const page = await (await read("", aliceToken)).json<{ comparisons: { id: string }[]; nextCursor: string }>()
    expect(page.comparisons.map(({ id }) => id)).toEqual(ids.slice(0, 20))
    const cursor = "?cursor=" + encodeURIComponent(page.nextCursor)
    const second = await (await read(cursor, aliceToken)).json<{ comparisons: { id: string }[]; nextCursor: null }>()
    expect(second.comparisons.map(({ id }) => id)).toEqual([...ids.slice(20), "old"])
    expect(second.nextCursor).toBeNull()
    const bob = await (await read("?cursor=1000:ref-19", bobToken)).json()
    expect(bob).toEqual({ comparisons: [snapshot("ref-20", 500)], nextCursor: null })
  })

  it("rejects unsupported methods and malformed or ambiguous read parameters", async () => {
    const write = await read("", aliceToken, "POST")
    expect(write.status).toBe(405)
    expect(write.headers.get("Allow")).toBe("GET")
    for (const query of ["?cursor=", "?cursor=-1:id", "?cursor=9007199254740991:id", "?cursor=1:a:b",
      "?cursor=1:a&cursor=1:b", "?id=a&id=b", "?id=a&cursor=1:a", "?id=%2F"]) {
      expect((await read(query, aliceToken)).status).toBe(400)
    }
  })

  it("refuses anonymous, expired and revoked sessions", async () => {
    expect((await read("")).status).toBe(401)
    expect((await read("", expiredToken)).status).toBe(401)
    const logout = await staging.fetch(request("/api/account/logout", aliceToken, "POST"), enabled())
    expect(logout.status).toBe(200)
    expect((await read("", aliceToken)).status).toBe(401)
    expect((await read("", bobToken)).status).toBe(200)
  })

  it("fails closed when the comparison table is unavailable", async () => {
    fixture.sqlite.exec("DROP TABLE account_comparisons")
    const response = await read("", aliceToken)
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ status: "unavailable" })
  })
})
