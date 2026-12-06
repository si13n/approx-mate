import { describe, expect, it, vi } from "vitest"
import { MAX_JOB_TEXT_LENGTH, type JobAnalysis, type JobFactStatus } from "../src/lib/jobAnalysis"
import { getJobAnalysisResponse, type JobAnalysisEnv } from "./jobAnalysis"
import { jobAnalysisFixtures, richJobFixture } from "./jobAnalysisFixtures"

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

function withoutEvidence(status: JobFactStatus): JobAnalysis {
  const fact = { status, evidence: [] }
  return { title: fact, company: fact, salary: fact, contract: fact, workMode: fact, location: fact }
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

  it("grounds expanded facts, skills and risk notes and drops unsupported entries", async () => {
    const { expected, vacancy } = richJobFixture
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(provider({
      ...expected,
      details: {
        ...expected.details,
        required: [...expected.details.required, "Requires a medical degree"],
        risks: [...expected.details.risks, "Excessive office hours"],
        preferred: [...expected.details.preferred, ...expected.details.required],
      },
    }))
    const response = await getJobAnalysisResponse(request({ kind: "text", value: vacancy }), environment(), fetcher)
    expect(await response.json()).toEqual({ analysis: expected })
    const format = JSON.parse(fetcher.mock.calls[0][1]?.body as string).text.format
    expect(format.schema.required).toContain("details")
    expect(format.schema.properties.details.additionalProperties).toBe(false)
  })

  it("does not treat a Polish language level as years of experience", async () => {
    const vacancy = "Koordynator recepcji w Łodzi. Wymagane: angielski B2."
    const found = (quote: string) => ({ status: "present" as const, evidence: [quote] })
    const { details } = richJobFixture.expected
    const empty = withoutEvidence("not_mentioned")
    const emptyDetails = Object.fromEntries(Object.keys(details.facts).map((key) => [key, empty.title]))
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(provider({
      ...empty,
      details: {
        ...details,
        facts: { ...details.facts, ...emptyDetails, experience: found("angielski B2") },
        required: ["angielski B2"],
      },
    }))
    const response = await getJobAnalysisResponse(request({ kind: "text", value: vacancy }), environment(), fetcher)
    expect(await response.json()).toMatchObject({
      analysis: { details: {
        facts: { experience: { status: "not_mentioned", evidence: [] } },
        required: ["angielski B2"],
      } },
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

  it("reads an allowed vacancy first, and sends only normalized text to OpenAI", async () => {
    const path = "https://boards.greenhouse.io/example/jobs/123"
    const canonical = "https://job-boards.greenhouse.io/example/jobs/123"
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: canonical } }))
      .mockResolvedValueOnce(new Response("<html></html>", { headers: { "Content-Type": "text/html" } }))
      .mockResolvedValueOnce(provider(first.expected))
    const response = await getJobAnalysisResponse(
      request({ kind: "url", value: path + "?tracking=private#section" }),
      environment(), fetcher, async () => first.vacancy,
    )

    expect(await response.json()).toEqual({ analysis: first.expected, sourceUrl: path })
    expect(fetcher.mock.calls.map(([url]) => String(url))).toEqual([path, canonical, "https://api.openai.com/v1/responses"])
    expect(fetcher.mock.calls[0][1]).toMatchObject({ redirect: "manual" })
    expect(fetcher.mock.calls[0][1]?.headers).toEqual({ Accept: "text/html,application/xhtml+xml;q=0.9" })
    expect(fetcher.mock.calls[0][1]?.signal).toBe(fetcher.mock.calls[1][1]?.signal)
    expect(JSON.parse(fetcher.mock.calls[2][1]?.body as string).input).toBe(first.vacancy)
  })

  it.each([
    () => new Response(null, { status: 302, headers: { Location: "https://example.com/job/123" } }),
    () => Response.json({ salary: 12000 }),
    () => new Response("Page", { headers: { "Content-Type": "text/html", "Content-Length": "1500001" } }),
    () => new Response("x".repeat(1_500_001), { headers: { "Content-Type": "text/html" } }),
  ])("falls back to pasted text when a vacancy cannot be fetched or read", async (makeResponse) => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(makeResponse())
    const extract = vi.fn(async () => first.vacancy)
    const response = await getJobAnalysisResponse(
      request({ kind: "url", value: "https://www.pracuj.pl/praca/qa,oferta,123" }),
      environment(), fetcher, extract,
    )
    expect(response.status).toBe(422)
    expect(await response.json()).toEqual({ error: "JOB_SOURCE_UNREADABLE", sourceUrl: "https://www.pracuj.pl/praca/qa,oferta,123" })
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(extract).not.toHaveBeenCalled()
  })

  it.each([
    [401, "JOB_SOURCE_RESTRICTED"],
    [403, "JOB_SOURCE_RESTRICTED"],
    [404, "JOB_SOURCE_MISSING"],
    [410, "JOB_SOURCE_MISSING"],
    [408, "JOB_SOURCE_TEMPORARY"],
    [429, "JOB_SOURCE_TEMPORARY"],
    [503, "JOB_SOURCE_TEMPORARY"],
  ] as const)("preserves the original link for an upstream HTTP %s", async (status, error) => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(null, { status }))
    const sourceUrl = "https://www.pracuj.pl/praca/qa,oferta,123"
    const response = await getJobAnalysisResponse(
      request({ kind: "url", value: "pracuj.pl/praca/qa%2Coferta%2c123?tracking=private#section" }),
      environment(), fetcher,
    )
    expect(response.status).toBe(422)
    expect(await response.json()).toEqual({ error, sourceUrl })
    expect(fetcher.mock.calls.map(([url]) => String(url))).toEqual([sourceUrl])
  })

  it.each([
    "http://www.pracuj.pl/praca/qa,oferta,123",
    "https://www.pracuj.pl:8443/praca/qa,oferta,123",
    "https://user@www.pracuj.pl/praca/qa,oferta,123",
    "https://www.pracuj.pl.example.com/praca/qa,oferta,123",
    "https://www.pracuj.pl/praca/search",
    "https://www.pracuj.pl/praca/qa%2Falternate%2Coferta%2C123",
  ])("only fetches allowlisted HTTPS vacancy routes", async (url) => {
    const fetcher = vi.fn<typeof fetch>()
    const response = await getJobAnalysisResponse(request({ kind: "url", value: url }), environment(), fetcher)
    expect(await response.json()).toEqual({ error: "JOB_INPUT_UNSUPPORTED" })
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

  it("recognizes quotes wrapped in punctuation only if the inner wording is in the vacancy", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(provider({
      ...first.expected,
      salary: { status: "present", evidence: ["“EUR 80,000–95,000 gross per year”", "“EUR 200,000”"] },
    }))
    const response = await getJobAnalysisResponse(request({ kind: "text", value: first.vacancy }), environment(), fetcher)
    expect(await response.json()).toMatchObject({ analysis: { salary: first.expected.salary } })
  })

  it("retries a quote-free model result with a short evidence excerpt and checks it against the full input", async () => {
    const vacancy = [
      "Senior QA Engineer", "Example Company", "Kraków",
      ...Array(20).fill("Our engineering team works together to ship improvements and support colleagues."),
      "14 000 PLN gross per month", "18 000 PLN gross per month", "Hybrid, UoP",
    ].join("\n")
    const empty = withoutEvidence("ambiguous")
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(provider({ ...empty, salary: { status: "conflict", evidence: [] } }))
      .mockResolvedValueOnce(provider({
        ...empty,
        title: { status: "present", evidence: ["Senior QA Engineer"] },
        company: { status: "present", evidence: ["Invented Company"] },
        salary: { status: "present", evidence: ["14 000 PLN gross per month"] },
      }))
    const response = await getJobAnalysisResponse(request({ kind: "text", value: vacancy }), environment(), fetcher)
    const input = JSON.parse(fetcher.mock.calls[1][1]?.body as string).input as string
    expect(input.length).toBeLessThanOrEqual(360)
    expect(input).toContain("14 000 PLN gross per month\n18 000 PLN gross per month")
    expect(fetcher.mock.calls[0][1]?.signal).toBe(fetcher.mock.calls[1][1]?.signal)
    expect(await response.json()).toMatchObject({
      analysis: {
        title: { status: "present", evidence: ["Senior QA Engineer"] },
        company: { status: "ambiguous", evidence: [] },
        salary: { status: "ambiguous", evidence: ["14 000 PLN gross per month"] },
      },
    })
  })

  it("asks for pasted text when a public page yields no verifiable evidence", async () => {
    const empty = withoutEvidence("not_mentioned")
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("<html></html>", { headers: { "Content-Type": "text/html" } }))
      .mockResolvedValueOnce(provider(empty))
    const response = await getJobAnalysisResponse(
      request({ kind: "url", value: "https://job-boards.greenhouse.io/example/jobs/123" }),
      environment(), fetcher, async () => "Unavailable vacancy page",
    )
    expect(response.status).toBe(422)
    expect(await response.json()).toEqual({ error: "JOB_SOURCE_UNREADABLE", sourceUrl: "https://job-boards.greenhouse.io/example/jobs/123" })
    expect(fetcher).toHaveBeenCalledTimes(2)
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
