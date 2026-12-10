import { createHash } from "node:crypto"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { getAccountSessionResponse, getSessionAccountId } from "./accountSessions"
import { createAccountTestDb } from "./accountTestDb"

const origin = "https://approxmate.me"
const cookieName = "__Host-approxmate-session"
const alice = "a".repeat(43)
const bob = "b".repeat(43)
const expired = "e".repeat(43)
let fixture: ReturnType<typeof createAccountTestDb>

function request(token?: string, options: { logout?: boolean; from?: string; method?: string } = {}) {
  const headers = new Headers()
  if (token) headers.set("Cookie", `theme=light; ${cookieName}=${token}`)
  if (options.from) headers.set("Origin", options.from)
  const path = options.logout ? "logout" : "session"
  return new Request(`${origin}/api/account/${path}`, {
    headers,
    method: options.method ?? (options.logout ? "POST" : "GET"),
  })
}

beforeEach(() => {
  fixture = createAccountTestDb()
  const { sqlite } = fixture
  const account = sqlite.prepare("INSERT INTO accounts (id, issuer, subject) VALUES (?, ?, ?)")
  account.run("account-a", "https://accounts.google.com", "subject-a")
  account.run("account-b", "https://accounts.google.com", "subject-b")
  const session = sqlite.prepare("INSERT INTO account_sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)")
  session.run(createHash("sha256").update(alice).digest("hex"), "account-a", Date.now() + 60_000)
  session.run(createHash("sha256").update(bob).digest("hex"), "account-b", Date.now() + 60_000)
  session.run(createHash("sha256").update(expired).digest("hex"), "account-a", Date.now() - 1)
})

afterEach(() => fixture.sqlite.close())

describe("account sessions", () => {
  it("reports unavailable on deployments without account storage", async () => {
    const response = await getAccountSessionResponse(request())
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: "unavailable" })
    expect(response.headers.get("Cache-Control")).toBe("private, no-store")
  })

  it("resolves distinct accounts from the cookie and keeps IDs out of the status response", async () => {
    const aliceRequest = new Request(`${origin}/api/account/session?accountId=account-b`, { headers: request(alice).headers })
    expect(await getSessionAccountId(aliceRequest, fixture.database)).toBe("account-a")
    expect(await getSessionAccountId(request(bob), fixture.database)).toBe("account-b")
    const response = await getAccountSessionResponse(aliceRequest, fixture.database)
    expect(await response.json()).toEqual({ status: "signed-in" })
    expect(response.headers.get("Cache-Control")).toBe("private, no-store")
  })

  it("treats absent, expired, unknown and ambiguous cookies as signed out", async () => {
    for (const token of [undefined, expired, "x".repeat(43), `${alice}; ${cookieName}=${bob}`]) {
      const response = await getAccountSessionResponse(request(token), fixture.database)
      expect(await response.json()).toEqual({ status: "signed-out" })
    }
  })

  it("rejects cross-origin, missing-origin and GET logout requests", async () => {
    for (const from of ["https://example.com", undefined]) {
      const response = await getAccountSessionResponse(request(alice, { logout: true, from }), fixture.database)
      expect(response.status).toBe(403)
      expect(response.headers.get("Set-Cookie")).toBeNull()
    }
    const get = await getAccountSessionResponse(request(alice, { logout: true, method: "GET" }), fixture.database)
    expect(get.status).toBe(405)
    expect(get.headers.get("Allow")).toBe("POST")
    expect(await getSessionAccountId(request(alice), fixture.database)).toBe("account-a")
  })

  it("revokes only the submitted session and clears the app cookie", async () => {
    const response = await getAccountSessionResponse(request(alice, { logout: true, from: origin }), fixture.database)
    expect(response.status).toBe(200)
    expect(response.headers.get("Set-Cookie")).toBe(`${cookieName}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax`)
    expect(await getSessionAccountId(request(alice), fixture.database)).toBeUndefined()
    expect(await getSessionAccountId(request(bob), fixture.database)).toBe("account-b")
  })

  it("returns a retryable error without clearing the session on a failed logout write", async () => {
    const failing = { prepare() { throw new Error("database unavailable") } }
    const response = await getAccountSessionResponse(request(alice, { logout: true, from: origin }), failing)
    expect(response.status).toBe(503)
    expect(response.headers.get("Set-Cookie")).toBeNull()
    expect(await getSessionAccountId(request(alice), fixture.database)).toBe("account-a")
  })

  it("removes an account's sessions with the account", async () => {
    fixture.sqlite.prepare("DELETE FROM accounts WHERE id = ?").run("account-a")
    expect(await getSessionAccountId(request(alice), fixture.database)).toBeUndefined()
    expect(await getSessionAccountId(request(bob), fixture.database)).toBe("account-b")
  })
})
