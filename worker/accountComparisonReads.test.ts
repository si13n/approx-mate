import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { emptyOffer } from "../src/lib/compareDrafts"
import { readComparisonImport } from "../src/lib/savedComparisons"
import { accountComparisonExportPath, accountComparisonsPath } from "./accountComparisonReads"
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

describe("private comparison export", () => {
  function download(token?: string, query = "", method = "GET") {
    return staging.fetch(request(accountComparisonExportPath + query, token, method), enabled())
  }

  it("downloads only owned snapshots in browser-importable pages", async () => {
    const saved = Array.from({ length: 102 }, (_, i) => snapshot(`ref-${String(i).padStart(3, "0")}`))
    for (const entry of saved) await insertAccountComparison(fixture.database, "alice", entry)
    const bob = snapshot("ref-000", 1_000, "Bob only")
    await insertAccountComparison(fixture.database, "bob", bob)

    const first = await download(aliceToken, "?accountId=bob")
    expect(first.status).toBe(200)
    expect(first.headers.get("Cache-Control")).toBe("private, no-store")
    expect(first.headers.get("Vary")).toBe("Cookie")
    expect(first.headers.get("Content-Disposition")).toBe('attachment; filename="approxmate-comparisons.json"')
    const json = await first.text()
    expect(JSON.parse(json)).toEqual({ version: 1, comparisons: saved.slice(0, 100) })
    expect(await readComparisonImport(new File([json], "approxmate-comparisons.json"))).toEqual({ entries: saved.slice(0, 100) })

    const link = first.headers.get("Link")?.match(/^<([^>]+)>; rel="next"$/)?.[1]
    expect(link).toBe(accountComparisonExportPath + "?cursor=1000%3Aref-099")
    const second = await staging.fetch(request(link!, aliceToken), enabled())
    expect(await second.json()).toEqual({ version: 1, comparisons: saved.slice(100) })
    expect(second.headers.get("Link")).toBeNull()
    expect(await (await download(bobToken)).json()).toEqual({ version: 1, comparisons: [bob] })
    expect(await (await download(bobToken, "?cursor=1000:ref-099")).json()).toEqual({ version: 1, comparisons: [] })
  })

  it("returns an empty importable file when there are no snapshots", async () => {
    const response = await download(aliceToken)
    expect(response.status).toBe(200)
    expect(response.headers.get("Link")).toBeNull()
    const file = new File([await response.text()], "approxmate-comparisons.json")
    expect(await readComparisonImport(file)).toEqual({ entries: [] })
  })

  it("returns errors without an attachment for disabled, expired, revoked or invalid requests", async () => {
    const disabled = await staging.fetch(request(accountComparisonExportPath, aliceToken), { ACCOUNT_DB: fixture.database })
    const denied = await download()
    const expired = await download(expiredToken)
    const invalid = await download(aliceToken, "?id=ref-001")
    const badCursor = await download(aliceToken, "?cursor=invalid")
    const write = await download(aliceToken, "", "POST")
    await staging.fetch(request("/api/account/logout", aliceToken, "POST"), enabled())
    const revoked = await download(aliceToken)
    const errors = [disabled, denied, expired, invalid, badCursor, write, revoked]
    expect(errors.map(({ status }) => status)).toEqual([503, 401, 401, 400, 400, 405, 401])
    for (const response of errors) {
      expect(response.headers.get("Content-Disposition")).toBeNull()
      expect(response.headers.get("Link")).toBeNull()
      expect(response.headers.get("Cache-Control")).toBe("private, no-store")
    }
  })
})

describe("private comparison deletion", () => {
  function deleteEnv() {
    return { ...enabled(), ACCOUNT_ORIGIN: origin, ACCOUNT_COMPARISONS_DELETE: "1" }
  }

  function remove(query: string, token?: string, requestOrigin: string | null = origin, body?: string) {
    const headers = new Headers()
    if (requestOrigin !== null) headers.set("Origin", requestOrigin)
    if (token) headers.set("Cookie", `__Host-approxmate-session=${token}`)
    return staging.fetch(new Request(origin + accountComparisonsPath + query, {
      method: "DELETE", headers, body,
    }), deleteEnv())
  }

  it("deletes only the owned snapshot; list, detail and export reflect the deletion", async () => {
    const alice = snapshot("shared-id", 1_000, "Alice")
    const bob = snapshot("shared-id", 1_000, "Bob")
    const remaining = snapshot("alice-only")
    const bobOnly = snapshot("bob-only")
    for (const entry of [alice, remaining]) await insertAccountComparison(fixture.database, "alice", entry)
    for (const entry of [bob, bobOnly]) await insertAccountComparison(fixture.database, "bob", entry)

    const deleted = await remove("?id=shared-id", aliceToken)
    expect(deleted.status).toBe(200)
    expect(await deleted.json()).toEqual({ status: "deleted" })
    expect(deleted.headers.get("Cache-Control")).toBe("private, no-store")
    expect(deleted.headers.get("Vary")).toBe("Cookie")
    expect(await (await read("", aliceToken)).json()).toEqual({ comparisons: [remaining], nextCursor: null })
    expect((await read("?id=shared-id", aliceToken)).status).toBe(404)
    const exported = await staging.fetch(request(accountComparisonExportPath, aliceToken), enabled())
    expect(await exported.json()).toEqual({ version: 1, comparisons: [remaining] })
    expect(await (await read("?id=shared-id", bobToken)).json()).toEqual({ comparison: bob })
    const repeated = await remove("?id=shared-id", aliceToken)
    const foreign = await remove("?id=bob-only", aliceToken)
    expect([repeated.status, foreign.status]).toEqual([404, 404])
    expect(await repeated.json()).toEqual(await foreign.json())
    expect(await (await read("?id=bob-only", bobToken)).json()).toEqual({ comparison: bobOnly })
    expect(await (await read("?id=alice-only", aliceToken)).json()).toEqual({ comparison: remaining })
  })

  it("requires independent flags, the database and exact HTTPS configured origin", async () => {
    await insertAccountComparison(fixture.database, "alice", snapshot("keep"))
    for (const env of [
      {}, enabled(), { ...deleteEnv(), ACCOUNT_DB: undefined },
      { ...deleteEnv(), ACCOUNT_COMPARISONS_READ: "0" },
      { ...deleteEnv(), ACCOUNT_COMPARISONS_DELETE: "true" },
      { ...deleteEnv(), ACCOUNT_ORIGIN: undefined },
      { ...deleteEnv(), ACCOUNT_ORIGIN: origin + "/" },
      { ...deleteEnv(), ACCOUNT_ORIGIN: "https://other.example.com" },
    ]) {
      const response = await staging.fetch(request(accountComparisonsPath + "?id=keep", aliceToken, "DELETE"), env)
      expect(response.status).toBe(503)
      expect(response.headers.get("Cache-Control")).toBe("private, no-store")
    }
    const insecure = new Request("http://staging.example.com" + accountComparisonsPath + "?id=keep", { method: "DELETE" })
    expect((await staging.fetch(insecure, { ...deleteEnv(), ACCOUNT_ORIGIN: "http://staging.example.com" })).status).toBe(503)
    expect((await read("?id=keep", aliceToken)).status).toBe(200)
  })

  it("rejects cross-origin, missing origin, anonymous, expired and revoked sessions", async () => {
    await insertAccountComparison(fixture.database, "alice", snapshot("keep"))
    for (const header of ["https://evil.example.com", "null", null, origin + ".evil.example.com"]) {
      const response = await remove("?id=keep", aliceToken, header)
      expect(response.status).toBe(403)
      expect(response.headers.get("Cache-Control")).toBe("private, no-store")
    }
    expect((await remove("?id=keep")).status).toBe(401)
    expect((await remove("?id=keep", expiredToken)).status).toBe(401)
    await staging.fetch(request("/api/account/logout", aliceToken, "POST"), enabled())
    expect((await remove("?id=keep", aliceToken)).status).toBe(401)
    expect(fixture.sqlite.prepare("SELECT count(*) AS count FROM account_comparisons WHERE account_id = ?").get("alice")?.count).toBe(1)
  })

  it("rejects ambiguous or invalid IDs, extra parameters, bodies and unsupported endpoints", async () => {
    await insertAccountComparison(fixture.database, "alice", snapshot("keep"))
    for (const query of ["", "?id=", "?id=%2F", "?id=keep&id=keep", "?id=keep&accountId=bob", "?id=keep&cursor=1:a", "?id=" + "a".repeat(129)]) {
      expect((await remove(query, aliceToken)).status).toBe(400)
    }
    expect((await remove("?id=keep", aliceToken, origin, '{"id":"keep"}')).status).toBe(400)
    expect((await read("?id=keep", aliceToken, "POST")).status).toBe(405)
    expect((await staging.fetch(request(accountComparisonExportPath, aliceToken, "DELETE"), deleteEnv())).status).toBe(405)
    expect((await read("?id=keep", aliceToken)).status).toBe(200)
  })

  it("reports storage failure without claiming successful deletion", async () => {
    fixture.sqlite.exec("DROP TABLE account_comparisons")
    const response = await remove("?id=missing", aliceToken)
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ status: "unavailable" })
    expect(response.headers.get("Cache-Control")).toBe("private, no-store")
  })
})
