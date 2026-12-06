import {
  isJobAnalysis,
  isJobAnalysisError,
  isJobLink,
  isRecord,
  MAX_JOB_TEXT_LENGTH,
  normalizeJobText,
  type JobAnalysisResponse,
} from "./jobAnalysis"

export async function requestJobAnalysis(source: string): Promise<JobAnalysisResponse> {
  if (source.length > MAX_JOB_TEXT_LENGTH) return { error: "JOB_INPUT_TOO_LONG" }
  const value = normalizeJobText(source)
  if (!value) return { error: "JOB_INPUT_INVALID" }
  const kind = isJobLink(value) ? "url" : "text"
  const signal = AbortSignal.timeout(kind === "url" ? 27_000 : 20_000)
  try {
    const response = await fetch("/api/job-analysis", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ input: { kind, value } }),
      signal,
    })
    const data: unknown = await response.json().catch(() => null)
    if (signal.aborted) return { error: "AI_TIMEOUT" }
    const sourceUrl = kind === "url" && isRecord(data) && typeof data.sourceUrl === "string"
      ? safeSourceUrl(data.sourceUrl)
      : undefined
    if (!response.ok) {
      return { error: isRecord(data) && isJobAnalysisError(data.error) ? data.error : "AI_UNAVAILABLE", sourceUrl }
    }
    if (isRecord(data) && isJobAnalysis(data.analysis)) return { analysis: data.analysis, sourceUrl }
    return { error: "AI_INVALID_OUTPUT" }
  } catch {
    return { error: signal.aborted ? "AI_TIMEOUT" : "AI_UNAVAILABLE" }
  }
}

function safeSourceUrl(value: string): string | undefined {
  try {
    const url = new URL(value)
    if (url.protocol === "https:" && !url.username && !url.password) return url.href
  } catch {
    // Ignore malformed response metadata.
  }
}
