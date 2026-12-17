import {
  isJobAnalysis, isRecord, jobAnalysisFields, jobDetailFields, jobDetailLists,
  type JobAnalysis, type JobFact,
} from "../../src/lib/jobAnalysis"
import { quotedSalaryAmounts } from "../../src/lib/jobSalaryAmounts"
import type { EvalCase, FactExpectation } from "./cases"

export interface Usage {
  input: number
  cachedInput: number
  output: number
}

export interface Observation {
  status: number
  body?: unknown
  ms: number
  usage?: Usage
  costUsd?: number
}

interface Check {
  metric: string
  item: string
  pass: boolean
}

const salaryMetrics = ["Salary amounts", "Salary currency", "Salary period", "Salary basis"]
const criticalMetrics = ["Salary status", ...salaryMetrics, "Contract", "Location", "Work mode"]

function normalize(text: string) {
  return text.normalize("NFC").replace(/\s+/g, " ").trim()
}

function matches(fact: JobFact | undefined, expected: FactExpectation) {
  const { match } = expected
  return fact?.status === expected.status
    && (!match || fact.evidence.some((quote) => match.test(quote)))
}

function matchesList(checks: Check[], name: string, quotes: string[], expected: RegExp[], valid: boolean) {
  if (!expected.length) {
    checks.push({ metric: `${name} absence`, item: name, pass: valid && quotes.length === 0 })
    return
  }
  const contains = (pattern: RegExp) => quotes.some((quote) => pattern.test(quote))
  expected.forEach((pattern) => checks.push({ metric: `${name} recall`, item: String(pattern), pass: contains(pattern) }))
  quotes.forEach((quote, index) => checks.push({
    metric: `${name} precision`,
    item: `quote ${index + 1}`,
    pass: expected.some((pattern) => pattern.test(quote)),
  }))
}

export function evaluate(scenario: EvalCase, observation: Observation) {
  const { body, status } = observation
  const raw = isRecord(body) ? body.analysis : undefined
  const analysis = status === 200 && isJobAnalysis(raw) && raw.details ? raw : undefined
  const details = analysis?.details
  const checks: Check[] = []
  const check = (metric: string, pass: boolean, item = metric) => checks.push({ metric, pass, item })
  const facts = details?.facts
  const expected = scenario.expected
  check("Schema", Boolean(analysis))

  if (scenario.input.kind === "url") {
    check("Source link", Boolean(analysis && isRecord(body) && body.sourceUrl === scenario.input.value))
  }

  const scalars = [
    ["Contract", expected.contract, analysis?.contract],
    ["Location", expected.location, analysis?.location],
    ["Work mode", expected.workMode, analysis?.workMode],
    ["Seniority", expected.seniority, facts?.seniority],
    ["Experience", expected.experience, facts?.experience],
  ] as const
  for (const [name, expectation, fact] of scalars) {
    if (expectation) check(name, matches(fact, expectation))
  }

  if (expected.salary) {
    const salary = analysis?.salary
    const quotedPay = salary?.evidence ?? []
    const compensationTerms = [...quotedPay, ...(facts?.salaryCurrencyPeriod.evidence ?? []), ...(facts?.salaryBasis.evidence ?? [])]
    check("Salary status", matches(salary, expected.salary))
    if (expected.salary.amounts) {
      const actual = quotedSalaryAmounts(quotedPay).sort((left, right) => left - right)
      const target = expected.salary.amounts
      check("Salary amounts", actual.length === target.length && actual.every((value, index) => value === target[index]))
    }
    for (const [name, pattern] of [
      ["Salary currency", expected.salary.currency], ["Salary period", expected.salary.period], ["Salary basis", expected.salary.basis],
    ] as const) {
      if (pattern) check(name, compensationTerms.some((quote) => pattern.test(quote)))
    }
  }

  const conflicts = expected.conflicts
  if (conflicts) {
    const keys = ["salary", "contract", "location", "workMode"] as const
    check("Contradictions", Boolean(analysis && keys.every((field) =>
      (analysis[field].status === "conflict") === conflicts.includes(field),
    )))
  }

  for (const key of ["required", "preferred", "benefits", "risks"] as const) {
    if (expected[key]) matchesList(checks, key, details?.[key] ?? [], expected[key], Boolean(analysis))
  }

  const allFacts = analysis ? jobAnalysisFields.map((field) => analysis[field]) : []
  if (details) allFacts.push(...jobDetailFields.map((field) => details.facts[field]))
  const quotes = [...allFacts.flatMap((fact) => fact.evidence), ...jobDetailLists.flatMap((key) => details?.[key] ?? [])]
  const source = scenario.input.kind === "text" ? normalize(scenario.input.value) : undefined
  if (source) quotes.forEach((quote, index) => check("Verbatim quotes", source.includes(normalize(quote)), `quote ${index + 1}`))

  let unsupportedCriticalFacts = 0
  for (const fact of criticalFacts(analysis)) {
    if (fact.status !== "present" && fact.status !== "conflict") continue
    const enoughQuotes = fact.status === "conflict" ? new Set(fact.evidence).size >= 2 : fact.evidence.length > 0
    const supported = enoughQuotes && (source === undefined || fact.evidence.every((quote) => source.includes(normalize(quote))))
    check("Critical facts with evidence", supported)
    if (!supported) unsupportedCriticalFacts++
  }

  return {
    id: scenario.id,
    language: scenario.language,
    sector: scenario.sector,
    kind: scenario.input.kind,
    expectRestriction: scenario.input.kind === "url" && Boolean(scenario.input.expectRestriction),
    hasAnalysis: Boolean(analysis),
    observation,
    checks,
    unsupportedCriticalFacts,
    error: isRecord(body) && typeof body.error === "string" ? body.error : undefined,
  }
}

function criticalFacts(analysis: JobAnalysis | undefined) {
  return analysis ? [analysis.salary, analysis.contract, analysis.location, analysis.workMode] : []
}

export type EvalResult = ReturnType<typeof evaluate>

function tally(checks: Check[]) {
  return { pass: checks.filter((check) => check.pass).length, count: checks.length }
}

function percent({ pass, count }: ReturnType<typeof tally>) {
  return count ? `${pass}/${count} (${(100 * pass / count).toFixed(1)}%)` : "—"
}

function percentile(numbers: number[], quantile: number) {
  const sorted = [...numbers].sort((a, b) => a - b)
  return sorted[Math.ceil(sorted.length * quantile) - 1]
}

export function summarize(results: EvalResult[]) {
  const checks = results.flatMap((result) => result.checks)
  const metrics = [...new Set(checks.map((check) => check.metric))]
    .map((name) => ({ name, ...tally(checks.filter((check) => check.metric === name)) }))
  const schema = tally(checks.filter((check) => check.metric === "Schema"))
  const salaryExactness = tally(results.filter((result) => result.kind === "text")
    .flatMap((result) => result.checks.filter((check) => salaryMetrics.includes(check.metric))))
  const critical = tally(checks.filter((check) => criticalMetrics.includes(check.metric)))
  const unsupportedCriticalFacts = results.reduce((total, result) => total + result.unsupportedCriticalFacts, 0)
  const quoteChecks = tally(checks.filter((check) => check.metric === "Verbatim quotes"))
  const gates = [
    { name: "100% valid responses", pass: schema.count > 0 && schema.pass === schema.count, result: percent(schema) },
    { name: "100% exact compensation terms on text fixtures", pass: salaryExactness.count > 0 && salaryExactness.pass === salaryExactness.count, result: percent(salaryExactness) },
    { name: "At least 95% critical-field accuracy", pass: critical.count > 0 && critical.pass / critical.count >= .95, result: percent(critical) },
    { name: "No unsupported critical facts or non-verbatim text quotes", pass: quoteChecks.count > 0 && quoteChecks.pass === quoteChecks.count && unsupportedCriticalFacts === 0, result: `${unsupportedCriticalFacts} unsupported, ${percent(quoteChecks)} text quotes verified` },
  ]
  const times = results.filter((result) => result.observation.status === 200).map((result) => result.observation.ms)
  return {
    metrics, gates,
    latency: { count: times.length, p50: percentile(times, .5), p95: percentile(times, .95) },
  }
}

function sourceOutcome(result: EvalResult) {
  if (result.kind !== "url") return "—"
  if (result.hasAnalysis) return result.expectRestriction ? "Access restored" : "Readable"
  if (!result.expectRestriction) return "Expected readable, no analysis"
  return result.observation.status === 422 && result.error === "JOB_SOURCE_RESTRICTED"
    ? "Expected restriction"
    : "Unexpected failure"
}

export function formatReport(results: EvalResult[]) {
  const { metrics, gates, latency } = summarize(results)
  const urlResponses = results.filter((result) => result.kind === "url")
  const expectedReadable = urlResponses.filter((result) => !result.expectRestriction)
  const availability = (sources: EvalResult[]) => percent({
    pass: sources.filter((result) => result.hasAnalysis).length,
    count: sources.length,
  })
  const successfulCritical = tally(results.filter((result) => result.observation.status === 200)
    .flatMap((result) => result.checks.filter((check) => criticalMetrics.includes(check.metric))))
  const cases = results.map((result) => {
    const run = result.observation
    const failures = [...new Set(result.checks.filter((check) => !check.pass).map((check) => check.metric))]
    const outcome = run.status === 200 ? failures.join(", ") || "All checks passed" : result.error ?? "Request failed"
    const source = sourceOutcome(result)
    return `| ${result.id} | ${result.kind} | ${result.language.toUpperCase()} | ${result.sector} | ${run.status || "—"} | ${run.ms} | ${source} | ${outcome} |`
  })
  const costRows = results.flatMap(({ observation }) => observation.costUsd === undefined ? [] : [observation.costUsd])
  const usage = results.flatMap(({ observation }) => observation.usage ? [observation.usage] : [])
  const tokens = usage.reduce((sum, entry) => ({
    input: sum.input + entry.input,
    cachedInput: sum.cachedInput + entry.cachedInput,
    output: sum.output + entry.output,
  }), { input: 0, cachedInput: 0, output: 0 })
  return [
    "| Case | Input | Language | Sector | HTTP | Time (ms) | Source | Outcome |",
    "| --- | --- | --- | --- | ---: | ---: | --- | --- |", ...cases, "",
    "| Metric | Result |", "| --- | ---: |",
    `| URL analysis availability | ${availability(urlResponses)} |`,
    `| Expected-readable URL availability | ${availability(expectedReadable)} |`,
    `| Critical-field accuracy on HTTP 200 responses | ${percent(successfulCritical)} |`,
    ...metrics.map((metric) => `| ${metric.name} | ${percent(metric)} |`), "",
    `Successful-response latency (n=${latency.count}): p50 ${latency.p50 ?? "—"} ms, p95 ${latency.p95 ?? "—"} ms.`, "",
    ...(usage.length ? [`Observed usage (n=${usage.length}): ${tokens.input} input tokens (${tokens.cachedInput} cached), ${tokens.output} output tokens.`, ""] : []),
    costRows.length ? `Estimated OpenAI cost (n=${costRows.length}): $${costRows.reduce((sum, cost) => sum + cost, 0).toFixed(6)} total.` : "OpenAI cost: unavailable for this run.",
    "", "| Quality gate | Status | Result |", "| --- | --- | --- |",
    ...gates.map(({ name, pass, result }) => `| ${name} | ${pass ? "Pass" : "Fail"} | ${result} |`),
  ].join("\n")
}
