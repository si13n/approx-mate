import { expect, it, vi } from "vitest"
import { MAX_CV_LENGTH } from "../src/lib/cvMatch"
import { getCvMatchResponse } from "./cvMatch"

const url = "https://approxmate.me/api/cv-match"
const cv = "Wrote Playwright tests.\nDeployed services using Docker."
const requirements = {
  required: ["Playwright", "3 years of Kubernetes", "Polish B2"],
  preferred: ["Playwright", "Docker"],
}

function request(body: unknown, origin = "https://approxmate.me") {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "CF-Connecting-IP": "192.0.2.4", Origin: origin },
    body: JSON.stringify(body),
  })
}

function environment(success = true) {
  return {
    OPENAI_API_KEY: "test-key",
    OPENAI_JOB_XRAY_MODEL: " test-model ",
    JOB_ANALYSIS_RATE_LIMIT: { limit: vi.fn(async () => ({ success })) },
  }
}

function provider(result: unknown) {
  return Response.json({
    status: "completed",
    output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(result) }] }],
  })
}

it("returns only indexed matches, preserving exact evidence and downgrading invented quotes", async () => {
  const env = environment()
  const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(provider({ matches: [
    { requirementIndex: 3, status: "confirmed", evidence: "Deployed services using Docker." },
    { requirementIndex: 0, status: "confirmed", evidence: "Wrote Playwright tests." },
    { requirementIndex: 2, status: "confirmed", evidence: "I speak Polish at B2." },
    { requirementIndex: 1, status: "related", evidence: "Deployed services using Docker." },
  ] }))

  const response = await getCvMatchResponse(request({ cv, requirements }), env, fetcher)
  expect(response.status).toBe(200)
  expect(response.headers.get("Cache-Control")).toBe("no-store")
  expect(await response.json()).toEqual({ matches: [
    { requirementIndex: 0, status: "confirmed", evidence: "Wrote Playwright tests." },
    { requirementIndex: 1, status: "related", evidence: "Deployed services using Docker." },
    { requirementIndex: 2, status: "not_shown", evidence: "" },
    { requirementIndex: 3, status: "confirmed", evidence: "Deployed services using Docker." },
  ] })
  expect(env.JOB_ANALYSIS_RATE_LIMIT.limit).toHaveBeenCalledWith({ key: "192.0.2.4" })
  const [endpoint, config] = fetcher.mock.calls[0]
  expect(endpoint).toBe("https://api.openai.com/v1/responses")
  const sent = JSON.parse(String(config?.body))
  expect(sent).toMatchObject({ model: "test-model", store: false, text: { format: { type: "json_schema", strict: true } } })
  expect(JSON.parse(sent.input)).toEqual({
    cv,
    requirements: [
      { requirementIndex: 0, kind: "required", text: "Playwright" },
      { requirementIndex: 1, kind: "required", text: "3 years of Kubernetes" },
      { requirementIndex: 2, kind: "required", text: "Polish B2" },
      { requirementIndex: 3, kind: "preferred", text: "Docker" },
    ],
  })
})

it("rejects a provider response with a missing or repeated requirement", async () => {
  const match = { requirementIndex: 0, status: "confirmed", evidence: "Wrote Playwright tests." }
  for (const matches of [[match], [match, match, match, match]]) {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(provider({ matches }))
    const response = await getCvMatchResponse(request({ cv, requirements }), environment(), fetcher)
    expect(response.status).toBe(502)
    expect(await response.json()).toEqual({ error: "AI_INVALID_OUTPUT" })
  }
})

it("rejects invalid, oversized, cross-origin and rate-limited requests before calling OpenAI", async () => {
  const fetcher = vi.fn<typeof fetch>()
  const env = environment()
  const requests = [
    { input: request({ cv: "https://example.com/cv", requirements }), status: 400 },
    { input: request({ cv, requirements: { required: [], preferred: [] } }), status: 400 },
    { input: request({ cv: "x".repeat(MAX_CV_LENGTH + 1), requirements }), status: 413 },
    { input: request({ cv, requirements }, "https://other.example"), status: 400 },
    { input: request({ cv, requirements, extra: "x".repeat(120_000) }), status: 413 },
  ]
  for (const { input, status } of requests) {
    const response = await getCvMatchResponse(input, env, fetcher)
    expect(response.status).toBe(status)
  }
  expect(env.JOB_ANALYSIS_RATE_LIMIT.limit).not.toHaveBeenCalled()

  const limited = await getCvMatchResponse(request({ cv, requirements }), environment(false), fetcher)
  expect(limited.status).toBe(429)
  expect(await limited.json()).toEqual({ error: "AI_RATE_LIMITED" })
  expect(fetcher).not.toHaveBeenCalled()
})
