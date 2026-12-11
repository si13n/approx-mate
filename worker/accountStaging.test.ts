import { describe, expect, it } from "vitest"
import staging from "./accountStaging"

const origin = "https://staging.example.com"

describe("account staging Worker", () => {
  it.each(["/", "/compare"])("serves the account check at %s", async (path) => {
    const response = await staging.fetch(new Request(origin + path), {})
    expect(response.status).toBe(200)
    expect(response.headers.get("cache-control")).toBe("private, no-store")
    expect(response.headers.get("referrer-policy")).toBe("no-referrer")
    expect(response.headers.get("content-security-policy")).toContain("form-action 'self' https://accounts.google.com")
    const page = await response.text()
    expect(page).toContain('action="/api/account/google/start" method="post"')
    expect(page).toContain('action="/api/account/logout" method="post"')
    expect(page).toContain('href="/api/account/session"')
  })

  it("exposes the account API and leaves product APIs out of staging", async () => {
    const session = await staging.fetch(new Request(origin + "/api/account/session"), {})
    expect(await session.json()).toEqual({ status: "unavailable" })
    const start = await staging.fetch(new Request(origin + "/api/account/google/start", { method: "POST" }), {})
    expect(start.status).toBe(503)
    const jobAnalysis = await staging.fetch(new Request(origin + "/api/job-analysis", { method: "POST" }), {})
    expect(jobAnalysis.status).toBe(404)
  })
})
