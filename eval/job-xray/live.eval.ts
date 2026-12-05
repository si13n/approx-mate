import { writeFile } from "node:fs/promises"
import { setTimeout } from "node:timers/promises"
import { expect, it } from "vitest"
import { isRecord } from "../../src/lib/jobAnalysis"
import { extractJobAnalysis } from "../../worker/openaiJobXray"
import { cases, type EvalCase } from "./cases"
import { evaluate, formatReport, summarize, type Observation, type Usage } from "./metrics"

function providerUsage(data: unknown): Usage | undefined {
  if (!isRecord(data) || !isRecord(data.usage)) return
  const { input_tokens: input, output_tokens: output, input_tokens_details: details } = data.usage
  const cachedInput = isRecord(details) ? details.cached_tokens ?? 0 : 0
  if (typeof input !== "number" || typeof output !== "number" || typeof cachedInput !== "number") return
  return { input, cachedInput, output }
}

async function evaluateWithModel(scenario: EvalCase, key: string): Promise<Observation> {
  const start = performance.now()
  const model = process.env.OPENAI_JOB_XRAY_MODEL
  const usage: Usage = { input: 0, cachedInput: 0, output: 0 }
  let measured = false
  let missingUsage = false
  const measure: typeof fetch = async (...args) => {
    const response = await fetch(...args)
    if (response.ok) {
      const data: unknown = await response.clone().json().catch(() => undefined)
      const tokens = providerUsage(data)
      if (tokens) {
        measured = true
        usage.input += tokens.input
        usage.cachedInput += tokens.cachedInput
        usage.output += tokens.output
      } else {
        missingUsage = true
      }
    }
    return response
  }
  const result = await extractJobAnalysis(scenario.input.value, key, model, measure)
  const standardRate = !model || ["gpt-5.4-mini", "gpt-5.4-mini-2026-03-17"].includes(model)
  const costUsd = measured && !missingUsage && standardRate
    ? ((usage.input - usage.cachedInput) * .75 + usage.cachedInput * .075 + usage.output * 4.5) / 1_000_000
    : undefined
  return { status: "analysis" in result ? 200 : 502, body: result, ms: Math.round(performance.now() - start), costUsd, usage: measured ? usage : undefined }
}

async function evaluateWithEndpoint(scenario: EvalCase, endpoint: URL): Promise<Observation> {
  const start = performance.now()
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ input: scenario.input }),
      redirect: "error",
      signal: AbortSignal.timeout(28_000),
    })
    return { status: res.status, body: await res.json().catch(() => undefined), ms: Math.round(performance.now() - start) }
  } catch {
    return { status: 0, ms: Math.round(performance.now() - start) }
  }
}

it("measures Job X-Ray on the golden dataset", async () => {
  const mode = process.env.JOB_XRAY_EVAL_MODE ?? "api"
  if (mode !== "api" && mode !== "model") throw new Error("JOB_XRAY_EVAL_MODE must be api or model")
  const apiKey = process.env.OPENAI_API_KEY
  if (mode === "model" && !apiKey) throw new Error("Set OPENAI_API_KEY for model evaluation")
  const endpoint = new URL(process.env.JOB_XRAY_EVAL_ENDPOINT ?? "http://127.0.0.1:8787/api/job-analysis")
  const interval = Number(process.env.JOB_XRAY_EVAL_INTERVAL_MS ?? (mode === "api" ? 16_000 : 0))
  if (!Number.isFinite(interval) || interval < 0) throw new Error("JOB_XRAY_EVAL_INTERVAL_MS must be nonnegative")
  const results = []
  for (const scenario of cases) {
    if (mode === "model" && scenario.input.kind === "url") continue
    if (results.length && interval) await setTimeout(interval)
    const observation = mode === "model" && apiKey
      ? await evaluateWithModel(scenario, apiKey)
      : await evaluateWithEndpoint(scenario, endpoint)
    results.push(evaluate(scenario, observation))
  }

  const report = formatReport(results)
  console.log(report)
  if (process.env.JOB_XRAY_EVAL_OUTPUT) await writeFile(process.env.JOB_XRAY_EVAL_OUTPUT, report + "\n", "utf8")
  expect(results.some(({ observation }) => observation.status === 200), "No successful Job X-Ray requests").toBe(true)
  if (process.env.JOB_XRAY_EVAL_ENFORCE === "1") {
    const failed = summarize(results).gates.filter((gate) => !gate.pass)
    expect(failed.map((gate) => gate.name), "Quality gates failed").toEqual([])
  }
})
