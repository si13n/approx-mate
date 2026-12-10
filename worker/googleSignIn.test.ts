import { createHash, generateKeyPairSync, sign } from "node:crypto"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { getSessionAccountId } from "./accountSessions"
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
})

function startRequest(from: string = origin) {
  return new Request(origin + googleStartPath, { method: "POST", headers: { Origin: from } })
}

async function begin() {
  const response = await getGoogleSignInResponse(startRequest(), env)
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
