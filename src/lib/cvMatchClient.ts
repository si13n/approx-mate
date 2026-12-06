import { isCvMatchResult, listMatchRequirements, type CvMatchResult, type MatchRequirements } from "./cvMatch"
import { isJobAnalysisError, isRecord, type JobAnalysisError } from "./jobAnalysis"

export async function requestCvMatch(
  cv: string,
  { required, preferred }: MatchRequirements,
  cancellation: AbortSignal,
): Promise<CvMatchResult | { error: JobAnalysisError }> {
  const timeout = AbortSignal.timeout(20_000)
  const signal = AbortSignal.any([timeout, cancellation])
  try {
    const response = await fetch("/api/cv-match", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cv, requirements: { required, preferred } }),
      signal,
    })
    const data: unknown = await response.json().catch(() => null)
    if (timeout.aborted) return { error: "AI_TIMEOUT" }
    if (!response.ok) {
      return { error: isRecord(data) && isJobAnalysisError(data.error) ? data.error : "AI_UNAVAILABLE" }
    }
    const count = listMatchRequirements({ required, preferred }).length
    return isCvMatchResult(data, count) ? data : { error: "AI_INVALID_OUTPUT" }
  } catch {
    return { error: timeout.aborted ? "AI_TIMEOUT" : "AI_UNAVAILABLE" }
  }
}
