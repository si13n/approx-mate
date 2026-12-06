import { isRecord } from "../src/lib/jobAnalysis"

export const jobToolsDefaultModel = "gpt-5.4-mini-2026-03-17"
export const jobToolsProviderTimeout = 15_000

export function readStructuredOutput<T>(response: unknown, validate: (value: unknown) => value is T): T | undefined {
  if (!isRecord(response) || response.status !== "completed" || !Array.isArray(response.output)) return
  for (const item of response.output) {
    if (!isRecord(item) || item.type !== "message" || !Array.isArray(item.content)) continue
    for (const content of item.content) {
      if (!isRecord(content) || content.type !== "output_text" || typeof content.text !== "string") continue
      const parsed: unknown = JSON.parse(content.text)
      if (validate(parsed)) return parsed
    }
  }
}
