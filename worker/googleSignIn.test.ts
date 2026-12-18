import { createHash, generateKeyPairSync, sign } from "node:crypto"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createAccountSession, getSessionAccountId } from "./accountSessions"
import staging from "./accountStaging"
import { googleDeleteStartPath } from "./accountDeleteVerification"
import { createAccountTestDb } from "./accountTestDb"
import { getGoogleSignInResponse, googleCallbackPath, googleStartPath, type GoogleAccountEnv } from "./googleSignIn"

const origin = "https://staging.approxmate.me"
const issuer = "https://accounts.google.com"
const clientId = "approxmate-test.apps.googleusercontent.com"
const secret = "test-client-secret"
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 })
const anotherKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "test-key", use: "sig", alg: "RS256" }
let fixture: ReturnType<typeof createAccountTestDb>
let env: GoogleAccountEnv

beforeEach(() => {
  fixture = createAccountTestDb()
  env = { ACCOUNT_DB: fixture.database, ACCOUNT_ORIGIN: origin, GOOGLE_OAUTH_CLIENT_ID: clientId, GOOGLE_OAUTH_CLIENT_SECRET: secret }
})

afterEach(() => {
  fixture.sqlite.close()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function startRequest(from: string = origin) {
  return new Request(origin + googleStartPath, { method: "POST", headers: { Origin: from } })
}

async function begin(request = startRequest()) {
  const response = await staging.fetch(request, env)
  expect(response.status).toBe(303)
  const authorization = new URL(response.headers.get("Location")!)
  const cookie = response.headers.get("Set-Cookie")!.split(";")[0]
  const state = authorization.searchParams.get("state")!
  const nonce = authorization.searchParams.get("nonce")!
  const challenge = authorization.searchParams.get("code_challenge")!
  const href = `${origin}${googleCallbackPath}?code=test-code&state=${state}`
  return { response, authorization, cookie, href, nonce, challenge }
}

function googleResponses(flow: Awaited<ReturnType<typeof begin>>, sub: string, overrides: Record<string, string | number | undefined> = {}, validSignature = true) {
  const f = vi.fn(async (target: URL | RequestInfo, options?: RequestInit): Promise<Response> => {
    if (String(target) === "https://www.googleapis.com/oauth2/v3/certs") {
      return Response.json({ keys: [jwk] })
    }
    expect(String(target)).toBe("https://oauth2.googleapis.com/token")
    expect(options?.method).toBe("POST")
    const fields = new URLSearchParams(String(options?.body))
    expect(fields.get("code")).toBe("test-code")
    expect(fields.get("client_id")).toBe(clientId)
    expect(fields.get("client_secret")).toBe(secret)
    expect(fields.get("redirect_uri")).toBe(origin + googleCallbackPath)
    expect(createHash("sha256").update(fields.get("code_verifier")!).digest("base64url")).toBe(flow.challenge)
    const now = Math.floor(Date.now() / 1000)
    const accessToken = "test-provider-token"
    const header = Buffer.from(JSON.stringify({ alg: "RS256", kid: "test-key" })).toString("base64url")
    const payload = Buffer.from(JSON.stringify({
      iss: issuer, sub, aud: clientId, nonce: flow.nonce, iat: now, exp: now + 600,
      at_hash: createHash("sha256").update(accessToken).digest().subarray(0, 16).toString("base64url"),
      ...overrides,
    })).toString("base64url")
    const message = `${header}.${payload}`
    const signature = sign("RSA-SHA256", Buffer.from(message), validSignature ? privateKey : anotherKey).toString("base64url")
    return Response.json({ access_token: accessToken, token_type: "Bearer", id_token: `${message}.${signature}` })
  })
  vi.stubGlobal("fetch", f)
  return f
}

function callback(flow: Awaited<ReturnType<typeof begin>>, prior = "") {
  return getGoogleSignInResponse(new Request(flow.href, { headers: { Cookie: `${flow.cookie}${prior ? `; ${prior}` : ""}` } }), env)
}

function appCookie(response: Response) {
  return response.headers.getSetCookie().find(cookie => cookie.startsWith("__Host-approxmate-session="))!.split(";")[0]
}

function statusRequest(cookie: string) {
  return new Request(origin + "/api/account/session", { headers: { Cookie: cookie } })
}

describe("Google account flow", () => {
  it("remains unavailable without configuration and requires a same-origin POST to start", async () => {
    expect((await getGoogleSignInResponse(startRequest(), {})).status).toBe(503)
    expect((await getGoogleSignInResponse(startRequest(), { ...env, ACCOUNT_ORIGIN: "http://localhost:8787" })).status).toBe(503)
    expect((await getGoogleSignInResponse(startRequest("https://other.example"), env)).status).toBe(403)
    expect((await getGoogleSignInResponse(new Request(origin + googleStartPath), env)).status).toBe(405)
  })

  it("uses a fixed redirect, minimal scope, PKCE and a short-lived same-browser cookie", async () => {
    const flow = await begin()
    expect(flow.authorization.origin).toBe(issuer)
    expect(flow.authorization.searchParams.get("redirect_uri")).toBe(origin + googleCallbackPath)
    expect(flow.authorization.searchParams.get("scope")).toBe("openid")
    expect(flow.authorization.searchParams.get("code_challenge_method")).toBe("S256")
    expect(flow.response.headers.get("Set-Cookie")).toContain("Max-Age=300; Secure; HttpOnly; SameSite=Lax")
    expect(flow.response.headers.get("Referrer-Policy")).toBe("no-referrer")
    expect(fixture.sqlite.prepare("SELECT count(*) AS total FROM account_sessions").get()?.total).toBe(0)
  })

  it("creates an app session after signature validation, reuses the account and rotates only the presented session", async () => {
    async function authenticate(subject: string, prior = "") {
      const flow = await begin()
      const google = googleResponses(flow, subject)
      const response = await callback(flow, prior)
      expect(response.status).toBe(303)
      expect(response.headers.get("Location")).toBe(origin + "/compare")
      expect(response.headers.getSetCookie()).toHaveLength(2)
      expect(response.headers.get("Set-Cookie")).not.toContain("test-provider-token")
      expect(google).toHaveBeenCalledTimes(2)
      expect((await callback(flow)).status).toBe(400)
      expect(google).toHaveBeenCalledTimes(2)
      return appCookie(response)
    }

    const alice = await authenticate("alice")
    const aliceOwner = await getSessionAccountId(statusRequest(alice), fixture.database)
    const bob = await authenticate("bob")
    const bobOwner = await getSessionAccountId(statusRequest(bob), fixture.database)
    expect(aliceOwner).toBeTruthy()
    expect(bobOwner).toBeTruthy()
    expect(aliceOwner).not.toBe(bobOwner)
    const rotated = await authenticate("alice", alice)
    expect(rotated).not.toBe(alice)
    expect(await getSessionAccountId(statusRequest(rotated), fixture.database)).toBe(aliceOwner)
    expect(await getSessionAccountId(statusRequest(alice), fixture.database)).toBeUndefined()
    expect(await getSessionAccountId(statusRequest(bob), fixture.database)).toBe(bobOwner)
  })

  it("rejects an unbound callback, expired transaction and provider denial", async () => {
    const flow = await begin()
    const google = googleResponses(flow, "alice")
    const wrongBrowser = new Request(flow.href)
    expect((await getGoogleSignInResponse(wrongBrowser, env)).status).toBe(400)
    fixture.sqlite.prepare("UPDATE account_oauth_transactions SET expires_at = 0").run()
    expect((await callback(flow)).status).toBe(400)
    const denied = await begin()
    const url = new URL(denied.href)
    url.searchParams.delete("code")
    url.searchParams.set("error", "access_denied")
    expect((await getGoogleSignInResponse(new Request(url, { headers: { Cookie: denied.cookie } }), env)).status).toBe(400)
    expect(google).not.toHaveBeenCalled()
    expect(fixture.sqlite.prepare("SELECT count(*) AS total FROM account_sessions").get()?.total).toBe(0)
  })

  it.each([
    { label: "signature", claims: {}, validSignature: false },
    { label: "nonce", claims: { nonce: "not-the-transaction-nonce" }, validSignature: true },
    { label: "audience", claims: { aud: "wrong-client" }, validSignature: true },
    { label: "issuer", claims: { iss: "https://other.example" }, validSignature: true },
    { label: "expiry", claims: { exp: 1 }, validSignature: true },
  ])("rejects an ID token with an invalid $label", async ({ claims, validSignature }) => {
    const flow = await begin()
    googleResponses(flow, "alice", claims, validSignature)
    const response = await callback(flow)
    expect(response.status).toBe(400)
    expect(response.headers.get("Set-Cookie")).not.toContain("__Host-approxmate-session")
    expect(fixture.sqlite.prepare("SELECT count(*) AS total FROM accounts").get()?.total).toBe(0)
  })
})

function deleteStartRequest(cookie?: string, from = origin) {
  const headers = new Headers({ Origin: from })
  if (cookie) headers.set("Cookie", cookie)
  return new Request(origin + googleDeleteStartPath, { method: "POST", headers })
}

function removeAccount(cookie: string) {
  return staging.fetch(new Request(origin + "/api/account", { method: "DELETE", headers: {
    Cookie: cookie, Origin: origin, "X-ApproxMate-Confirm": "delete-account",
  } }), env)
}

async function fixtureSession(subject: string) {
  return (await createAccountSession(new Request(origin), fixture.database, { issuer, subject })).split(";")[0]
}

function authNow() { return Math.floor(Date.now() / 1000) }

describe("purpose-bound Google account deletion verification", () => {
  let alice: string
  let aliceOther: string
  let bob: string
  beforeEach(async () => {
    env.ACCOUNT_DELETE = "1"
    alice = await fixtureSession("alice")
    aliceOther = await fixtureSession("alice")
    bob = await fixtureSession("bob")
  })

  it("requires the flag, correct origin, empty POST and a current session before starting", async () => {
    expect((await staging.fetch(deleteStartRequest(alice), { ...env, ACCOUNT_DELETE: undefined })).status).toBe(503)
    expect((await staging.fetch(deleteStartRequest(alice, "https://other.example"), env)).status).toBe(403)
    expect((await staging.fetch(deleteStartRequest(), env)).status).toBe(401)
    expect((await staging.fetch(new Request(origin + googleDeleteStartPath), env)).status).toBe(405)
    expect((await staging.fetch(new Request(origin + googleDeleteStartPath + "?subject=bob", {
      method: "POST", headers: { Cookie: alice, Origin: origin },
    }), env)).status).toBe(400)
    expect((await staging.fetch(new Request(origin + googleDeleteStartPath, {
      method: "POST", headers: { Cookie: alice, Origin: origin }, body: "{}",
    }), env)).status).toBe(400)
    expect(fixture.sqlite.prepare("SELECT count(*) AS total FROM account_delete_verifications").get()?.total).toBe(0)
  })

  it("accepts an empty POST stream", async () => {
    expect((await staging.fetch(new Request(origin + googleDeleteStartPath, {
      method: "POST", headers: { Cookie: alice, Origin: origin }, body: "",
    }), env)).status).toBe(303)
  })

  it("returns a signed UI verification to the localized explicit confirmation without deleting", async () => {
    const flow = await begin(new Request(origin + "/account/delete/verify?lang=pl", {
      method: "POST", headers: { Origin: origin, Cookie: alice }, body: "",
    }))
    googleResponses(flow, "alice", { auth_time: authNow() })
    const cookies = flow.response.headers.getSetCookie().map(cookie => cookie.split(";")[0]).join("; ")
    const response = await staging.fetch(new Request(flow.href, { headers: { Cookie: alice + "; " + cookies } }), env)
    expect(response.status).toBe(303)
    expect(response.headers.get("Location")).toBe("/account/delete?lang=pl")
    const page = await staging.fetch(new Request(origin + response.headers.get("Location"), { headers: { Cookie: alice } }), env)
    expect(await page.text()).toContain("Usuń konto na zawsze")
    expect(fixture.sqlite.prepare("SELECT count(*) AS total FROM accounts").get()?.total).toBe(2)
  })

  it("verifies the same Google identity and requires separate explicit deletion; proof is session scoped and one-time", async () => {
    expect((await removeAccount(alice)).status).toBe(403)
    const flow = await begin(deleteStartRequest(alice))
    expect(flow.cookie).toMatch(/^__Host-approxmate-delete-oauth=/)
    expect(flow.authorization.searchParams.get("prompt")).toBe("select_account")
    expect(JSON.parse(flow.authorization.searchParams.get("claims")!)).toEqual({ id_token: { auth_time: { essential: true } } })
    expect(flow.authorization.searchParams.get("scope")).toBe("openid")
    const google = googleResponses(flow, "alice", { auth_time: authNow() })
    const response = await callback(flow, alice)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: "verified" })
    expect(response.headers.get("Cache-Control")).toBe("private, no-store")
    expect(response.headers.get("Set-Cookie")).not.toContain("__Host-approxmate-session")
    expect((await callback(flow, alice)).status).toBe(400)
    expect(google).toHaveBeenCalledTimes(2)
    expect(fixture.sqlite.prepare("SELECT count(*) AS total FROM accounts").get()?.total).toBe(2)
    expect((await removeAccount(aliceOther)).status).toBe(403)
    expect((await removeAccount(bob)).status).toBe(403)
    expect((await removeAccount(alice)).status).toBe(200)
    expect((await removeAccount(alice)).status).toBe(401)
    expect(await getSessionAccountId(statusRequest(aliceOther), fixture.database)).toBeUndefined()
    expect(await getSessionAccountId(statusRequest(bob), fixture.database)).toBeTruthy()
  })

  it.each([
    { label: "different account", subject: "bob", authTime: () => authNow() },
    { label: "missing auth_time", subject: "alice", authTime: () => undefined },
    { label: "stale auth_time", subject: "alice", authTime: () => authNow() - 300 },
    { label: "future auth_time", subject: "alice", authTime: () => authNow() + 60 },
    { label: "malformed auth_time", subject: "alice", authTime: () => String(authNow()) },
  ])("rejects $label without switching or deleting accounts", async ({ subject, authTime }) => {
    const owner = await getSessionAccountId(statusRequest(alice), fixture.database)
    const flow = await begin(deleteStartRequest(alice))
    googleResponses(flow, subject, { auth_time: authTime() })
    const result = await callback(flow, alice)
    expect([400, 403]).toContain(result.status)
    expect(result.headers.get("Set-Cookie")).not.toContain("__Host-approxmate-session")
    expect(await getSessionAccountId(statusRequest(alice), fixture.database)).toBe(owner)
    expect((await removeAccount(alice)).status).toBe(403)
    expect(fixture.sqlite.prepare("SELECT count(*) AS total FROM accounts").get()?.total).toBe(2)
  })

  it("rejects invalid signatures, a different browser/session and a revoked session before granting proof", async () => {
    const flow = await begin(deleteStartRequest(alice))
    const google = googleResponses(flow, "alice", { auth_time: authNow() }, false)
    expect((await callback(flow, aliceOther)).status).toBe(400)
    expect((await callback(flow, bob)).status).toBe(400)
    expect((await callback(flow)).status).toBe(401)
    expect(google).not.toHaveBeenCalled()
    expect((await callback(flow, alice)).status).toBe(400)
    expect((await removeAccount(alice)).status).toBe(403)
    const next = await begin(deleteStartRequest(alice))
    const provider = googleResponses(next, "alice", { auth_time: authNow() })
    await staging.fetch(new Request(origin + "/api/account/logout", { method: "POST", headers: { Origin: origin, Cookie: alice } }), env)
    expect((await callback(next, alice)).status).toBe(400)
    expect(provider).not.toHaveBeenCalled()
    expect((await removeAccount(alice)).status).toBe(401)
  })

  it("supersedes prior proof/challenges on restart, rejects denial and expires an unused challenge", async () => {
    const first = await begin(deleteStartRequest(alice))
    googleResponses(first, "alice", { auth_time: authNow() })
    expect((await callback(first, alice)).status).toBe(200)
    const second = await begin(deleteStartRequest(alice))
    expect((await removeAccount(alice)).status).toBe(403)
    const third = await begin(deleteStartRequest(alice))
    const provider = googleResponses(second, "alice", { auth_time: authNow() })
    expect((await callback(second, alice)).status).toBe(400)
    const denied = new URL(third.href)
    denied.searchParams.delete("code")
    denied.searchParams.set("error", "access_denied")
    expect((await staging.fetch(new Request(denied, { headers: { Cookie: third.cookie + "; " + alice } }), env)).status).toBe(400)
    const fourth = await begin(deleteStartRequest(alice))
    fixture.sqlite.prepare("UPDATE account_delete_verifications SET expires_at = 0").run()
    expect((await callback(fourth, alice)).status).toBe(400)
    expect(provider).not.toHaveBeenCalled()
    expect((await removeAccount(alice)).status).toBe(403)
  })

  it("expires proof at provider authentication age, even before the transaction deadline", async () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    const now = Math.floor(Date.now() / 1000) * 1000
    vi.setSystemTime(now)
    const flow = await begin(deleteStartRequest(alice))
    googleResponses(flow, "alice", { auth_time: authNow() - 299 })
    expect((await callback(flow, alice)).status).toBe(200)
    vi.setSystemTime(now + 1000)
    expect((await removeAccount(alice)).status).toBe(403)
  })

  it("rejects completion when a new challenge supersedes the pending provider exchange", async () => {
    const flow = await begin(deleteStartRequest(alice))
    const provider = googleResponses(flow, "alice", { auth_time: authNow() })
    const reply = provider.getMockImplementation()!
    provider.mockImplementation(async (target, options) => {
      if (String(target) === "https://oauth2.googleapis.com/token") await begin(deleteStartRequest(alice))
      return reply(target, options)
    })
    expect((await callback(flow, alice)).status).toBe(403)
    expect((await removeAccount(alice)).status).toBe(403)
  })

  it("does not grant proof from ordinary sign-in, even with recent auth_time and without migration 0004", async () => {
    fixture.sqlite.exec("DROP TABLE account_delete_verifications")
    const flow = await begin()
    googleResponses(flow, "alice", { auth_time: authNow() })
    expect(flow.authorization.searchParams.has("claims")).toBe(false)
    const result = await callback(flow, alice)
    expect(result.status).toBe(303)
    expect((await removeAccount(appCookie(result))).status).toBe(503)
    expect((await staging.fetch(deleteStartRequest(appCookie(result)), env)).status).toBe(503)
  })

  it("does not finish a verification after the original session is revoked during provider exchange", async () => {
    const flow = await begin(deleteStartRequest(alice))
    const provider = googleResponses(flow, "alice", { auth_time: authNow() })
    const reply = provider.getMockImplementation()!
    provider.mockImplementation(async (target, options) => {
      if (String(target) === "https://oauth2.googleapis.com/token") {
        await staging.fetch(new Request(origin + "/api/account/logout", { method: "POST", headers: { Origin: origin, Cookie: alice } }), env)
      }
      return reply(target, options)
    })
    expect((await callback(flow, alice)).status).toBe(403)
    expect((await removeAccount(alice)).status).toBe(401)
  })
})
