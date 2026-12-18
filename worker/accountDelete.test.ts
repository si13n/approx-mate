import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { emptyOffer } from "../src/lib/compareDrafts"
import { accountDeletePath } from "./accountDelete"
import { insertAccountComparison } from "./accountComparisons"
import { accountTokenHash, createAccountSession, getSessionAccountId } from "./accountSessions"
import staging from "./accountStaging"
import { createAccountTestDb, seedDeleteVerification } from "./accountTestDb"

const origin = "https://staging.example.com"
const issuer = "https://accounts.google.com"
const cookieName = "__Host-approxmate-session"
const now = 1_800_000_000_000
let fixture: ReturnType<typeof createAccountTestDb>
let alice: string, aliceOther: string, bob: string, aliceId: string, bobId: string

function req(path: string, cookie?: string, method = "GET", headers: HeadersInit = {}, body?: string) {
  const requestHeaders = new Headers(headers)
  if (cookie) requestHeaders.set("Cookie", cookie)
  return new Request(origin + path, { method, headers: requestHeaders, body })
}

function remove(cookie?: string, options: { origin?: string | null; confirmation?: string | null; query?: string; body?: string; method?: string } = {}) {
  const headers = new Headers()
  if (options.origin !== null) headers.set("Origin", options.origin ?? origin)
  if (options.confirmation !== null) headers.set("X-ApproxMate-Confirm", options.confirmation ?? "delete-account")
  return staging.fetch(req(accountDeletePath + (options.query ?? ""), cookie, options.method ?? "DELETE", headers, options.body), enabled())
}

function enabled() {
  return { ACCOUNT_DB: fixture.database, ACCOUNT_ORIGIN: origin, ACCOUNT_DELETE: "1", ACCOUNT_COMPARISONS_READ: "1" }
}

async function signIn(subject: string) {
  const cookie = await createAccountSession(req("/"), fixture.database, { issuer, subject })
  return cookie.split(";")[0]
}

function snapshot(name: string) {
  return {
    id: "shared-id", name, savedAt: now,
    offers: { A: { ...emptyOffer("B2B"), amount: "20000" }, B: { ...emptyOffer("UoP"), amount: "18000" } },
  }
}

async function session(cookie: string) {
  return (await staging.fetch(req("/api/account/session", cookie), enabled())).json()
}

async function comparisons(cookie: string) {
  return staging.fetch(req("/api/account/comparisons", cookie), enabled())
}

function counts(id: string) {
  const count = (table: string, column: string) => fixture.sqlite.prepare(`SELECT count(*) AS count FROM ${table} WHERE ${column} = ?`).get(id)?.count
  return { accounts: count("accounts", "id"), sessions: count("account_sessions", "account_id"), comparisons: count("account_comparisons", "account_id") }
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(now)
  fixture = createAccountTestDb()
  alice = await signIn("alice")
  aliceOther = await signIn("alice")
  bob = await signIn("bob")
  await seedDeleteVerification(fixture.sqlite, alice, now)
  aliceId = (await getSessionAccountId(req("/", alice), fixture.database))!
  bobId = (await getSessionAccountId(req("/", bob), fixture.database))!
  await insertAccountComparison(fixture.database, aliceId, snapshot("Alice"))
  await insertAccountComparison(fixture.database, bobId, snapshot("Bob"))
  // Even expired session rows must be removed with the account.
  fixture.sqlite.prepare("INSERT INTO account_sessions(token_hash, account_id, expires_at) VALUES (?, ?, ?)")
    .run(await accountTokenHash("e".repeat(43)), aliceId, now - 1)
})

afterEach(() => {
  fixture.sqlite.close()
  vi.useRealTimers()
})

describe("gated account deletion", () => {
  it("atomically removes the account, all its sessions and snapshots without affecting another account", async () => {
    expect(counts(aliceId)).toEqual({ accounts: 1, sessions: 3, comparisons: 1 })
    const response = await remove(alice)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: "deleted" })
    expect(response.headers.get("Cache-Control")).toBe("private, no-store")
    expect(response.headers.get("Vary")).toBe("Cookie")
    expect(response.headers.getSetCookie()).toEqual([
      "__Host-approxmate-session=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax",
      "__Host-approxmate-oauth=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax",
      "__Host-approxmate-delete-oauth=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax",
    ])
    expect(counts(aliceId)).toEqual({ accounts: 0, sessions: 0, comparisons: 0 })
    expect(counts(bobId)).toEqual({ accounts: 1, sessions: 1, comparisons: 1 })
    expect(fixture.sqlite.prepare("SELECT count(*) AS total FROM account_delete_verifications").get()?.total).toBe(0)
    for (const cookie of [alice, aliceOther]) {
      expect(await session(cookie)).toEqual({ status: "signed-out" })
      expect((await comparisons(cookie)).status).toBe(401)
      expect((await staging.fetch(req("/api/account/comparisons/export", cookie), enabled())).status).toBe(401)
      expect((await remove(cookie)).status).toBe(401)
    }
    expect(await session(bob)).toEqual({ status: "signed-in" })
    expect(await (await comparisons(bob)).json()).toEqual({ comparisons: [snapshot("Bob")], nextCursor: null })
  })

  it("accepts an empty request stream without accepting a payload", async () => {
    expect((await remove(alice, { body: "{}" })).status).toBe(400)
    expect((await remove(alice, { body: "" })).status).toBe(200)
  })

  it("creates an empty new account if the same identity signs in later; old cookies stay revoked", async () => {
    expect((await remove(alice)).status).toBe(200)
    const newCookie = await signIn("alice")
    const newId = await getSessionAccountId(req("/", newCookie), fixture.database)
    expect(newId).toBeTruthy()
    expect(newId).not.toBe(aliceId)
    expect(await (await comparisons(newCookie)).json()).toEqual({ comparisons: [], nextCursor: null })
    expect(await session(aliceOther)).toEqual({ status: "signed-out" })
    expect((await remove(aliceOther)).status).toBe(401)
    expect(await session(newCookie)).toEqual({ status: "signed-in" })
  })

  it("requires a fresh provider proof scoped to the session, not a fresh app sign-in", async () => {
    expect((await remove(aliceOther)).status).toBe(403)
    expect((await remove(bob)).status).toBe(403)
    vi.setSystemTime(now + 5 * 60 * 1000)
    const stale = await remove(alice)
    expect(stale.status).toBe(403)
    expect(await stale.json()).toEqual({ status: "reauth-required" })
    expect(stale.headers.get("Set-Cookie")).toBeNull()
    expect(counts(aliceId).accounts).toBe(1)
    vi.setSystemTime(now - 1)
    expect((await remove(alice)).status).toBe(403)
    vi.setSystemTime(now + 5 * 60 * 1000)
    const fresh = await signIn("alice")
    expect((await remove(fresh)).status).toBe(403)
    await seedDeleteVerification(fixture.sqlite, fresh)
    expect((await remove(fresh)).status).toBe(200)
    expect(counts(aliceId).accounts).toBe(0)
  })

  it("denies missing, expired, unknown, ambiguous and revoked cookies", async () => {
    for (const cookie of [undefined, `${cookieName}=${"e".repeat(43)}`, `${cookieName}=${"x".repeat(43)}`, alice + "; " + bob]) {
      const result = await remove(cookie)
      expect(result.status).toBe(401)
      expect(result.headers.get("Set-Cookie")).toBeNull()
    }
    await staging.fetch(req("/api/account/logout", alice, "POST", { Origin: origin }), enabled())
    expect((await remove(alice)).status).toBe(401)
    expect(await session(aliceOther)).toEqual({ status: "signed-in" })
    expect(counts(aliceId)).toEqual({ accounts: 1, sessions: 2, comparisons: 1 })
  })

  it("requires an independent flag, configured exact HTTPS origin and existing database", async () => {
    const request = () => req(accountDeletePath, alice, "DELETE", { Origin: origin, "X-ApproxMate-Confirm": "delete-account" })
    for (const env of [{}, { ...enabled(), ACCOUNT_DELETE: undefined, ACCOUNT_COMPARISONS_DELETE: "1" }, { ...enabled(), ACCOUNT_DELETE: "true" },
      { ...enabled(), ACCOUNT_DB: undefined }, { ...enabled(), ACCOUNT_ORIGIN: undefined }, { ...enabled(), ACCOUNT_ORIGIN: origin + "/" }]) {
      const response = await staging.fetch(request(), env)
      expect(response.status).toBe(503)
      expect(response.headers.get("Cache-Control")).toBe("private, no-store")
    }
    const insecure = new Request("http://staging.example.com" + accountDeletePath, { method: "DELETE", headers: request().headers })
    expect((await staging.fetch(insecure, { ...enabled(), ACCOUNT_ORIGIN: "http://staging.example.com" })).status).toBe(503)
    expect(counts(aliceId).accounts).toBe(1)
  })

  it("requires the correct method, origin and explicit confirmation without accepting identity or body input", async () => {
    for (const from of [null, "null", "https://evil.example.com", origin + ".evil.example.com"]) {
      expect((await remove(alice, { origin: from })).status).toBe(403)
    }
    for (const opts of [{ confirmation: null }, { confirmation: "yes" }, { query: "?accountId=" + bobId }, { body: "{}" }]) {
      expect((await remove(alice, opts)).status).toBe(400)
    }
    for (const method of ["GET", "POST", "OPTIONS"]) {
      const response = await remove(alice, { method })
      expect(response.status).toBe(405)
      expect(response.headers.get("Allow")).toBe("DELETE")
    }
    expect(counts(aliceId)).toEqual({ accounts: 1, sessions: 3, comparisons: 1 })
    expect(counts(bobId)).toEqual({ accounts: 1, sessions: 1, comparisons: 1 })
  })

  it("rolls back a failed cascade and leaves sessions valid for a safe retry", async () => {
    fixture.sqlite.exec("CREATE TRIGGER fail_delete BEFORE DELETE ON account_comparisons BEGIN SELECT RAISE(ABORT, 'test failure'); END")
    const response = await remove(alice)
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ status: "unavailable" })
    expect(response.headers.get("Set-Cookie")).toBeNull()
    expect(counts(aliceId)).toEqual({ accounts: 1, sessions: 3, comparisons: 1 })
    expect(await session(aliceOther)).toEqual({ status: "signed-in" })
    fixture.sqlite.exec("DROP TRIGGER fail_delete")
    expect((await remove(alice)).status).toBe(200)
    expect(counts(aliceId)).toEqual({ accounts: 0, sessions: 0, comparisons: 0 })
  })
})
