import { describe, expect, it } from "vitest"
import { richJobFixture } from "../../worker/jobAnalysisFixtures"
import { cases, type EvalCase } from "./cases"
import { evaluate, formatReport, summarize } from "./metrics"

const scenario: EvalCase = {
  id: "metric-test",
  language: "en",
  sector: "tech",
  input: { kind: "text", value: richJobFixture.vacancy },
  expected: {
    salary: { status: "present", amounts: [16_000, 20_000], currency: /PLN/, period: /per month/, basis: /gross/ },
    contract: { status: "present", match: /UoP/ },
    required: [/Playwright/, /5 years/],
    preferred: [/accessibility/],
    benefits: [/medical insurance/],
    conflicts: [],
  },
}

describe("Job X-Ray evaluation metrics", () => {
  it("recognizes both amounts and multiple gold concepts in one verbatim quote", () => {
    const result = evaluate(scenario, { status: 200, body: { analysis: richJobFixture.expected }, ms: 1250 })
    expect(result.checks.every(({ pass }) => pass)).toBe(true)
    expect(result.checks.filter(({ metric }) => metric === "required recall")).toHaveLength(2)
    expect(result.checks.filter(({ metric }) => metric === "required precision")).toHaveLength(1)
    const report = summarize([result])
    expect(report.gates.every(({ pass }) => pass)).toBe(true)
    expect(report.latency).toEqual({ count: 1, p50: 1250, p95: 1250 })
  })

  it("distinguishes missing salary evidence, wrong classification and unsupported facts", () => {
    const original = richJobFixture.expected
    const result = evaluate(scenario, {
      status: 200,
      ms: 800,
      body: {
        analysis: {
          ...original,
          salary: { status: "present", evidence: ["25,000 PLN gross per month"] },
          details: { ...original.details, required: original.details.preferred, preferred: [] },
        },
      },
    })
    expect(result.unsupportedCriticalFacts).toBe(1)
    expect(result.checks.filter(({ pass }) => !pass).map(({ metric }) => metric)).toEqual(expect.arrayContaining([
      "Salary amounts", "required recall", "required precision", "preferred recall", "Verbatim quotes",
    ]))
    expect(summarize([result]).gates.filter(({ pass }) => !pass)).toHaveLength(3)
  })

  it("keeps known restrictions in release gates and reports readable sources separately", () => {
    const pracuj = cases.find(({ id }) => id === "pl-pracuj")!
    const lever = cases.find(({ id }) => id === "en-lever")!
    const blocked = { status: 422, body: { error: "JOB_SOURCE_RESTRICTED" }, ms: 10 }
    const success = { status: 200, body: { analysis: richJobFixture.expected, sourceUrl: lever.input.value }, ms: 100 }
    const results = [evaluate(pracuj, blocked), evaluate(lever, success)]
    const report = formatReport(results)
    expect(report).toContain("Expected restriction | JOB_SOURCE_RESTRICTED")
    expect(report).toContain("URL analysis availability | 1/2")
    expect(report).toContain("Expected-readable URL availability | 1/1")
    expect(summarize(results).metrics.find(({ name }) => name === "Schema")).toMatchObject({ pass: 1, count: 2 })

    const failures = formatReport([
      evaluate(lever, blocked),
      evaluate(pracuj, { ...blocked, status: 503 }),
      evaluate(lever, { status: 200, body: {}, ms: 20 }),
    ])
    expect(failures).toContain("Expected readable, no analysis | JOB_SOURCE_RESTRICTED")
    expect(failures).toContain("Unexpected failure | JOB_SOURCE_RESTRICTED")
    expect(failures).toContain("Expected-readable URL availability | 0/2")
    expect(formatReport([evaluate(pracuj, success)])).toContain("Access restored | Source link")
  })

  it("treats an unreadable URL as an evaluated failure and excludes it from successful latency", () => {
    const url = {
      ...scenario,
      input: { kind: "url" as const, value: "https://jobs.lever.co/example/123" },
    }
    const result = evaluate(url, { status: 422, body: { error: "JOB_SOURCE_UNREADABLE" }, ms: 50 })
    expect(result.error).toBe("JOB_SOURCE_UNREADABLE")
    expect(result.checks.find(({ metric }) => metric === "Schema")?.pass).toBe(false)
    expect(result.checks.find(({ metric }) => metric === "Salary amounts")?.pass).toBe(false)
    expect(result.checks.some(({ metric }) => metric === "Verbatim quotes")).toBe(false)
    expect(summarize([result]).latency.count).toBe(0)
  })
})
