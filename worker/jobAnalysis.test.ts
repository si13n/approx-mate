import { describe, expect, it, vi } from "vitest"
import { MAX_JOB_TEXT_LENGTH, type JobAnalysis } from "../src/lib/jobAnalysis"
import { getJobAnalysisResponse, type JobAnalysisEnv } from "./jobAnalysis"
import { jobAnalysisFixtures } from "./jobAnalysisFixtures"

const path = "https://approxmate.me/api/job-analysis"
const first = jobAnalysisFixtures[0]

function request(input: unknown) {
  return new Request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", "CF-Connecting-IP": "192.0.2.4" },
    body: JSON.stringify({ input }),
  })
}

function environment(): JobAnalysisEnv {
  return { OPENAI_API_KEY: "test-key", JOB_ANALYSIS_RATE_LIMIT: { limit: vi.fn(async () => ({ success: true })) } }
}

function provider(analysis: JobAnalysis) {
  return Response.json({
    status: "completed",
    output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(analysis) }] }],
    usage: { output_tokens: 200 },
  })
}

describe("job analysis worker", () => {
  it.each(jobAnalysisFixtures)("returns grounded terms for $name", async ({ vacancy, expected }) => {
    const env = { ...environment(), OPENAI_JOB_XRAY_MODEL: "override-model" }
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(provider(expected))
    const result = await getJobAnalysisResponse(request({ kind: "text", value: vacancy }), env, fetcher)

    expect(result.status).toBe(200)
    expect(result.headers.get("Cache-Control")).toBe("no-store")
    expect(await result.json()).toEqual({ analysis: expected })
    expect(env.JOB_ANALYSIS_RATE_LIMIT?.limit).toHaveBeenCalledWith({ key: "192.0.2.4" })

    const [url, config] = fetcher.mock.calls[0]
    expect(url).toBe("https://api.openai.com/v1/responses")
    expect(config?.headers).toMatchObject({ Authorization: "Bearer test-key" })
    expect(JSON.parse(config?.body as string)).toMatchObject({
      model: "override-model",
      store: false,
      input: vacancy,
      text: { format: { type: "json_schema", strict: true } },
    })
  })

  it("drops invented quotes and downgrades unsupported conflicts", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(provider({
      ...first.expected,
      salary: { status: "conflict", evidence: ["EUR 80,000–95,000 gross per year", "EUR 200,000"] },
      contract: { status: "present", evidence: ["B2B only"] },
    }))
    const response = await getJobAnalysisResponse(request({ kind: "text", value: first.vacancy }), environment(), fetcher)
    expect(await response.json()).toMatchObject({
      analysis: {
        salary: { status: "ambiguous", evidence: ["EUR 80,000–95,000 gross per year"] },
        contract: { status: "ambiguous", evidence: [] },
      },
    })
  })

  it.each([
    [{ kind: "text", value: " " }, 400, "JOB_INPUT_INVALID"],
    [{ kind: "text", value: "https://example.com/jobs/123" }, 400, "JOB_INPUT_UNSUPPORTED"],
    [{ kind: "url", value: "https://example.com/jobs/123" }, 400, "JOB_INPUT_UNSUPPORTED"],
    [{ kind: "text", value: "a".repeat(MAX_JOB_TEXT_LENGTH + 1) }, 413, "JOB_INPUT_TOO_LONG"],
  ] as const)("rejects invalid vacancy inputs before sending them to the provider", async (input, status, error) => {
    const fetcher = vi.fn<typeof fetch>()
    const response = await getJobAnalysisResponse(request(input), environment(), fetcher)
    expect(response.status).toBe(status)
    expect(await response.json()).toEqual({ error })
    expect(fetcher).not.toHaveBeenCalled()
  })

  it("returns unavailable without configuration and rate-limited when the client quota is exhausted", async () => {
    const input = { kind: "text", value: first.vacancy }
    const fetcher = vi.fn<typeof fetch>()
    const unavailable = await getJobAnalysisResponse(request(input), {}, fetcher)
    const limited = await getJobAnalysisResponse(request(input), {
      OPENAI_API_KEY: "test-key",
      JOB_ANALYSIS_RATE_LIMIT: { limit: async () => ({ success: false }) },
    }, fetcher)
    expect(unavailable.status).toBe(503)
    expect(await unavailable.json()).toEqual({ error: "AI_UNAVAILABLE" })
    expect(limited.status).toBe(429)
    expect(await limited.json()).toEqual({ error: "AI_RATE_LIMITED" })
    expect(fetcher).not.toHaveBeenCalled()
  })

  it("retries one provider outage and does not retry a rate limit", async () => {
    const input = { kind: "text", value: first.vacancy }
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(provider(first.expected))
    const recovered = await getJobAnalysisResponse(request(input), environment(), fetcher)
    expect(recovered.status).toBe(200)
    expect(fetcher).toHaveBeenCalledTimes(2)

    fetcher.mockReset().mockResolvedValueOnce(new Response(null, { status: 429 }))
    const limited = await getJobAnalysisResponse(request(input), environment(), fetcher)
    expect(await limited.json()).toEqual({ error: "AI_RATE_LIMITED" })
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it("discards a refusal and incomplete provider output", async () => {
    const refusal = { status: "completed", output: [{ type: "message", content: [{ type: "refusal", refusal: "extra provider data" }] }] }
    for (const body of [refusal, { status: "incomplete", output: [] }]) {
      const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json(body))
      const response = await getJobAnalysisResponse(request({ kind: "text", value: first.vacancy }), environment(), fetcher)
      expect(response.status).toBe(502)
      expect(await response.json()).toEqual({ error: "AI_INVALID_OUTPUT" })
    }
  })
})
