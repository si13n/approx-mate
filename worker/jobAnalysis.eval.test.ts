import { expect, it } from "vitest"
import { extractJobAnalysis } from "./openaiJobXray"
import { jobAnalysisFixtures } from "./jobAnalysisFixtures"

const live = process.env.JOB_XRAY_LIVE_EVAL === "1"

it.runIf(live).each(jobAnalysisFixtures)("extracts the expected salary status for $name", async ({ vacancy, expected }) => {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) throw new Error("Set OPENAI_API_KEY to run the live Job X-Ray evaluation")

  const result = await extractJobAnalysis(vacancy, apiKey, process.env.OPENAI_JOB_XRAY_MODEL)
  expect(result).toHaveProperty("analysis")
  if (!("analysis" in result)) return

  const { analysis } = result
  expect(analysis.salary.status).toBe(expected.salary.status)
  expect(analysis.contract.status).toBe(expected.contract.status)
  expect(analysis.workMode.status).toBe(expected.workMode.status)
  for (const quote of expected.salary.evidence) {
    expect(analysis.salary.evidence.some((actual) => actual.includes(quote))).toBe(true)
  }
}, 20_000)
