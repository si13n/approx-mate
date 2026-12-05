export const MAX_JOB_TEXT_LENGTH = 12_000
export const MAX_EVIDENCE_LENGTH = 320
export const MAX_EVIDENCE_ITEMS = 3

export const jobAnalysisFields = ["title", "company", "salary", "contract", "workMode", "location"] as const
export const jobFactStatuses = ["present", "not_mentioned", "ambiguous", "conflict"] as const
export type JobAnalysisField = typeof jobAnalysisFields[number]
export type JobFactStatus = typeof jobFactStatuses[number]

export interface JobFact {
  status: JobFactStatus
  evidence: string[]
}

export type JobAnalysis = Record<JobAnalysisField, JobFact>

const errorCodes = [
  "METHOD_NOT_ALLOWED",
  "JOB_INPUT_INVALID",
  "JOB_INPUT_TOO_LONG",
  "JOB_INPUT_UNSUPPORTED",
  "JOB_SOURCE_UNREADABLE",
  "AI_UNAVAILABLE",
  "AI_TIMEOUT",
  "AI_RATE_LIMITED",
  "AI_INVALID_OUTPUT",
] as const

export type JobAnalysisError = typeof errorCodes[number]
export type JobAnalysisResponse = { analysis: JobAnalysis; sourceUrl?: string } | { error: JobAnalysisError }

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function isJobAnalysis(value: unknown): value is JobAnalysis {
  if (!isRecord(value) || Object.keys(value).length !== jobAnalysisFields.length) return false
  return jobAnalysisFields.every((key) => {
    const fact = value[key]
    return isRecord(fact)
      && Object.keys(fact).length === 2
      && jobFactStatuses.some((status) => status === fact.status)
      && Array.isArray(fact.evidence)
      && fact.evidence.length <= MAX_EVIDENCE_ITEMS
      && fact.evidence.every((item) =>
        typeof item === "string" && item.trim().length > 0 && item.length <= MAX_EVIDENCE_LENGTH,
      )
  })
}

export function isJobAnalysisError(value: unknown): value is JobAnalysisError {
  return errorCodes.some((code) => code === value)
}

export function normalizeJobText(text: string): string {
  return text.normalize("NFC").replace(/\r\n?/g, "\n").trim()
}

export function isJobLink(text: string): boolean {
  return /^(?:[a-z][a-z\d+.-]*:\/\/|www\.)\S+$/i.test(text)
}
