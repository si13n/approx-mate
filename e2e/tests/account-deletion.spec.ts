import { test, expect, type BrowserContext } from "@playwright/test"
import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { createServer } from "node:https"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { AddressInfo } from "node:net"
import staging from "../../worker/accountStaging"
import { createAccountTestDb, seedDeleteVerification } from "../../worker/accountTestDb"
import { createAccountSession } from "../../worker/accountSessions"
import { deletePageCopy } from "../../worker/accountDeletePageCopy"
import type { GoogleAccountEnv } from "../../worker/googleSignIn"

test.use({ ignoreHTTPSErrors: true })
const path = "/account/delete"
type Db = ReturnType<typeof createAccountTestDb>

// Run the real staging handlers on loopback HTTPS against synthetic SQLite.
// Substitute only the external Google redirect with its denial callback; signed
// token exchange is exercised independently by googleSignIn.test.ts.
async function fixture(context: BrowserContext, db: Db) {
  const temp = mkdtempSync(join(tmpdir(), "approxmate-delete-e2e-"))
  const key = join(temp, "key.pem"), cert = join(temp, "cert.pem")
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1",
    "-subj", "/CN=localhost", "-keyout", key, "-out", cert], { stdio: "ignore" })
  const env: GoogleAccountEnv = {
    ACCOUNT_DB: db.database, ACCOUNT_DELETE: "1",
    GOOGLE_OAUTH_CLIENT_ID: "synthetic", GOOGLE_OAUTH_CLIENT_SECRET: "synthetic",
  }
  let origin = ""
  const server = createServer({ key: readFileSync(key), cert: readFileSync(cert) }, async (incoming, outgoing) => {
    try {
      const chunks: Buffer[] = []
      for await (const chunk of incoming) chunks.push(Buffer.from(chunk))
      const headers = new Headers()
      for (const [name, value] of Object.entries(incoming.headers)) {
        if (typeof value === "string") headers.set(name, value)
        else if (value) headers.set(name, value.join(", "))
      }
      const payload = Buffer.concat(chunks).toString()
      const response = await staging.fetch(new Request(origin + incoming.url, {
        method: incoming.method, headers, body: payload || undefined,
      }), env)
      for (const [name, value] of response.headers) if (name !== "set-cookie") outgoing.setHeader(name, value)
      outgoing.setHeader("Set-Cookie", response.headers.getSetCookie())
      const location = response.headers.get("Location")
      if (location?.startsWith("https://accounts.google.com/")) {
        const state = new URL(location).searchParams.get("state")
        outgoing.setHeader("Location", origin + "/api/account/google/callback?error=access_denied&state=" + state)
      }
      outgoing.statusCode = response.status
      outgoing.end(await response.text())
    } catch (error) {
      outgoing.statusCode = 500
      outgoing.end("Test adapter error: " + String(error))
    }
  })
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject)
    server.listen(0, "127.0.0.1", resolve)
  })
  origin = "https://127.0.0.1:" + (server.address() as AddressInfo).port
  env.ACCOUNT_ORIGIN = origin
  async function createSession(subject: string) {
    return (await createAccountSession(new Request(origin), db.database, { issuer: "https://accounts.google.com", subject })).split(";")[0]
  }
  const alice = await createSession("alice")
  const bob = await createSession("bob")
  await context.addCookies([{ name: "__Host-approxmate-session", value: alice.split("=")[1], url: origin, secure: true, httpOnly: true, sameSite: "Lax" }])
  return { alice, bob, env, origin, close: async () => {
    server.closeAllConnections()
    await new Promise<void>(resolve => server.close(() => resolve()))
    rmSync(temp, { recursive: true, force: true })
  } }
}

for (const locale of ["en", "pl", "ua"] as const) {
  test(`localized verification, cancel and final confirmation — ${locale}`, async ({ page, context }) => {
    const db = createAccountTestDb()
    const { alice, bob, origin, close } = await fixture(context, db)
    try {
      const t = deletePageCopy[locale]
      await page.setViewportSize({ width: locale === "en" ? 1440 : 320, height: 900 })
      await page.goto(origin + path + "?lang=" + locale)
      await expect(page.locator("html")).toHaveAttribute("lang", locale === "ua" ? "uk" : locale)
      await expect(page.getByRole("heading", { name: t.title, exact: true })).toBeVisible()
      await expect(page.getByRole("button", { name: t.confirm })).toHaveCount(0)
      await expect(page.getByRole("button", { name: t.verify })).toBeVisible()
      await test.info().attach("verification-" + locale, { body: await page.screenshot(), contentType: "image/png" })
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
      await page.getByRole("link", { name: t.cancel }).focus()
      await page.keyboard.press("Tab")
      await expect(page.getByRole("button", { name: t.verify })).toBeFocused()
      await page.keyboard.press("Enter")
      await expect(page).toHaveURL(origin + path + "?lang=" + locale + "&retry=1")
      await expect(page.getByRole("alert")).toContainText(t.failure)
      await expect(page.getByRole("button", { name: t.retry })).toBeVisible()
      await expect(page.getByRole("button", { name: t.confirm })).toHaveCount(0)
      // Synthetic proof is inserted after denied transaction (provider integration is covered separately).
      db.sqlite.prepare("DELETE FROM account_delete_verifications").run()
      await seedDeleteVerification(db.sqlite, alice)
      await page.goto(origin + path + "?lang=" + locale)
      await expect(page.getByRole("heading", { name: t.confirmTitle })).toBeVisible()
      await expect(page.getByRole("button", { name: t.confirm })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
      await test.info().attach("confirmation-" + locale, { body: await page.screenshot(), contentType: "image/png" })
      const button = page.getByRole("button", { name: t.confirm })
      expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(48)
      await page.getByRole("link", { name: t.cancel }).click()
      await expect(page).toHaveURL(origin + "/compare")
      expect(db.sqlite.prepare("SELECT count(*) AS total FROM accounts").get()?.total).toBe(2)
      await page.goto(origin + path + "?lang=" + locale)
      await page.getByRole("link", { name: t.cancel }).focus()
      await page.keyboard.press("Tab")
      await expect(button).toBeFocused()
      await page.keyboard.press("Enter")
      await expect(page.getByRole("heading", { name: t.deletedTitle })).toBeVisible()
      expect(db.sqlite.prepare("SELECT count(*) AS total FROM accounts").get()?.total).toBe(1)
      expect(await (await staging.fetch(new Request(origin + "/api/account/session", { headers: { Cookie: bob } }), { ACCOUNT_DB: db.database })).json()).toEqual({ status: "signed-in" })
      await page.goto(origin + path + "?lang=" + locale)
      await expect(page.getByRole("heading", { name: t.signedOut })).toBeVisible()
    } finally { await close(); db.sqlite.close() }
  })
}

test("expired proof and disabled flag never expose a usable final action", async ({ page, context }) => {
  const db = createAccountTestDb()
  const { alice, env, origin, close } = await fixture(context, db)
  try {
    await seedDeleteVerification(db.sqlite, alice)
    await page.goto(origin + path)
    db.sqlite.prepare("UPDATE account_delete_verifications SET expires_at = 0").run()
    await page.getByRole("button", { name: deletePageCopy.en.confirm }).click()
    await expect(page.getByRole("alert")).toContainText(deletePageCopy.en.stale)
    await expect(page.getByRole("button", { name: deletePageCopy.en.confirm })).toHaveCount(0)
    env.ACCOUNT_DELETE = undefined
    await page.goto(origin + path)
    await expect(page.getByRole("heading", { name: deletePageCopy.en.unavailable })).toBeVisible()
    await expect(page.getByRole("button")).toHaveCount(0)
    expect(db.sqlite.prepare("SELECT count(*) AS total FROM accounts").get()?.total).toBe(2)
  } finally { await close(); db.sqlite.close() }
})
