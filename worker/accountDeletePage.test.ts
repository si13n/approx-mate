import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { createAccountSession } from "./accountSessions"
import { createAccountTestDb, seedDeleteVerification } from "./accountTestDb"
import staging from "./accountStaging"
import type { GoogleAccountEnv } from "./googleSignIn"

const origin = "https://staging.example.com"
let fixture: ReturnType<typeof createAccountTestDb>
let env: GoogleAccountEnv
let alice: string, bob: string
const path = "/account/delete"
function get(url = path, cookie = alice, config = env) {
  return staging.fetch(new Request(origin + url, { headers: { Cookie: cookie } }), config)
}
function post(url: string, cookie = alice, body?: string, from = origin, config = env) {
  return staging.fetch(new Request(origin + url, {
    method: "POST", headers: { Cookie: cookie, Origin: from, "Content-Type": "application/x-www-form-urlencoded" }, body,
  }), config)
}
async function proof(cookie = alice) {
  const html = await (await get(path, cookie)).text()
  return /name="proof" value="([a-f0-9]{64})"/.exec(html)?.[1]
}
async function signIn(subject: string) {
  return (await createAccountSession(new Request(origin), fixture.database, { issuer: "https://accounts.google.com", subject })).split(";")[0]
}
function count() { return fixture.sqlite.prepare("SELECT count(*) AS total FROM accounts").get()?.total }

beforeEach(async () => {
  fixture = createAccountTestDb()
  env = { ACCOUNT_DB: fixture.database, ACCOUNT_ORIGIN: origin, ACCOUNT_DELETE: "1", GOOGLE_OAUTH_CLIENT_ID: "synthetic", GOOGLE_OAUTH_CLIENT_SECRET: "synthetic" }
  alice = await signIn("alice")
  bob = await signIn("bob")
})
afterEach(() => fixture.sqlite.close())

describe("staging account deletion confirmation", () => {
  it.each([["en", "en", "Verify with Google"], ["pl", "pl", "Zweryfikuj przez Google"], ["ua", "uk", "Підтвердити через Google"]])("localizes %s and does not offer deletion before verified", async (locale, lang, label) => {
    const response = await get(path + "?lang=" + locale)
    expect(response.status).toBe(200)
    expect(response.headers.get("Cache-Control")).toBe("private, no-store")
    expect(response.headers.get("Content-Security-Policy")).toContain("default-src 'none'")
    expect(response.headers.get("Referrer-Policy")).toBe("same-origin")
    const html = await response.text()
    expect(html).toContain(`<html lang="${lang}">`)
    expect(html).toContain(label)
    expect(html).not.toContain('name="proof"')
    expect(html).not.toContain('action="/account/delete/confirm')
    expect(count()).toBe(2)
  })
  it("fails closed outside configuration or session and never interpolates unknown language values", async () => {
    const disabled = { ...env, ACCOUNT_DELETE: undefined }
    expect((await get(path, alice, disabled)).status).toBe(503)
    expect(await (await get("/compare", alice, disabled)).text()).not.toContain('href="/account/delete"')
    expect(await (await get("/compare")).text()).toContain('href="/account/delete"')
    expect((await get(path, "", env)).status).toBe(401)
    const result = await get(path + "?lang=%3Cscript%3E")
    expect(await result.text()).not.toContain("<script>")
    expect((await get(path + "/confirm")).status).toBe(405)
    expect((await post(path + "/verify", alice, "", "https://other.example")).status).toBe(403)
    expect((await post(path + "/verify", alice, "unexpected=1")).status).toBe(400)
    expect(count()).toBe(2)
  })
  it("uses the bound UI callback only for the initiated flow, preserving locale and retry", async () => {
    const start = await post(path + "/verify?lang=ua", alice, "")
    expect(start.status).toBe(303)
    const auth = new URL(start.headers.get("Location")!)
    const cookies = start.headers.getSetCookie().map(c => c.split(";")[0]).join("; ")
    const callback = origin + "/api/account/google/callback?error=access_denied&state=" + auth.searchParams.get("state")
    const denied = await staging.fetch(new Request(callback, { headers: { Cookie: alice + "; " + cookies } }), env)
    expect(denied.status).toBe(303)
    expect(denied.headers.get("Location")).toBe(path + "?lang=ua&retry=1")
    expect(denied.headers.getSetCookie()).toHaveLength(2)
    expect((await get(path + "?lang=ua&retry=1")).status).toBe(200)
    expect(await (await get(path + "?lang=ua&retry=1")).text()).toContain("Повторити перевірку")
    expect(await proof()).toBeUndefined()
    const unbound = await staging.fetch(new Request(callback + "x", { headers: { Cookie: alice + "; " + cookies } }), env)
    expect(unbound.status).toBe(400)
    expect(count()).toBe(2)
  })
  it("rejects forged success, malformed, cross-origin and stale proof even with another verified account", async () => {
    expect(await (await get(path + "?result=verified")).text()).not.toContain('name="proof"')
    await seedDeleteVerification(fixture.sqlite, alice)
    await seedDeleteVerification(fixture.sqlite, bob)
    const old = await proof()
    expect(old).toMatch(/^[a-f0-9]{64}$/)
    expect((await post(path + "/confirm", alice, "proof=" + old, "https://other.example")).status).toBe(403)
    expect((await post(path + "/confirm", alice, "proof=" + old + "&x=1")).status).toBe(400)
    expect((await post(path + "/confirm", bob, "proof=" + old)).status).toBe(403)
    fixture.sqlite.prepare("UPDATE account_delete_verifications SET expires_at = 0").run()
    expect((await post(path + "/confirm", alice, "proof=" + old)).status).toBe(403)
    expect(await proof()).toBeUndefined()
    expect(count()).toBe(2)
  })
  it("deletes only after a separate current confirmation, preserves other account, clears cookies and rejects replay", async () => {
    await seedDeleteVerification(fixture.sqlite, alice)
    const hash = await proof()
    expect(count()).toBe(2)
    const result = await post(path + "/confirm?lang=pl", alice, "proof=" + hash)
    expect(result.status).toBe(200)
    expect(await result.text()).toContain("Konto usunięte")
    expect(result.headers.getSetCookie()).toHaveLength(4)
    expect(result.headers.getSetCookie().every(cookie => cookie.includes("Max-Age=0"))).toBe(true)
    expect(count()).toBe(1)
    expect(await (await get("/api/account/session", bob)).json()).toEqual({ status: "signed-in" })
    expect((await post(path + "/confirm", alice, "proof=" + hash)).status).toBe(401)
  })
})
