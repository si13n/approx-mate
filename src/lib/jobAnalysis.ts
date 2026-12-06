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

export const jobDetailFields = [
  "salaryCurrencyPeriod", "salaryBasis", "variablePay", "seniority", "experience",
  "workArrangement", "hours", "team", "hiring", "start",
] as const
export const jobDetailLists = ["required", "preferred", "responsibilities", "benefits", "risks"] as const
export const MAX_DETAIL_ITEMS = 5
export type JobDetailField = typeof jobDetailFields[number]
export type JobDetailList = typeof jobDetailLists[number]

export type JobDetails = {
  facts: Record<JobDetailField, JobFact>
} & Record<JobDetailList, string[]>

export type JobAnalysis = Record<JobAnalysisField, JobFact> & { details?: JobDetails }

export const jobSourceErrors = [
  "JOB_SOURCE_UNREADABLE", "JOB_SOURCE_RESTRICTED", "JOB_SOURCE_MISSING", "JOB_SOURCE_TEMPORARY",
] as const
export type JobSourceError = typeof jobSourceErrors[number]

const errorCodes = [
  "METHOD_NOT_ALLOWED",
  "JOB_INPUT_INVALID",
  "JOB_INPUT_TOO_LONG",
  "JOB_INPUT_UNSUPPORTED",
  ...jobSourceErrors,
  "AI_UNAVAILABLE",
  "AI_TIMEOUT",
  "AI_RATE_LIMITED",
  "AI_INVALID_OUTPUT",
] as const

export type JobAnalysisError = typeof errorCodes[number]
export type JobAnalysisResponse = { analysis: JobAnalysis; sourceUrl?: string } | { error: JobAnalysisError; sourceUrl?: string }

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isEvidence(value: unknown, limit: number): value is string[] {
  return Array.isArray(value) && value.length <= limit && value.every((item) =>
    typeof item === "string" && item.trim().length > 0 && item.length <= MAX_EVIDENCE_LENGTH,
  )
}

function isJobFact(fact: unknown): fact is JobFact {
  return isRecord(fact)
    && Object.keys(fact).length === 2
    && jobFactStatuses.some((status) => status === fact.status)
    && isEvidence(fact.evidence, MAX_EVIDENCE_ITEMS)
}

function isJobDetails(value: unknown): value is JobDetails {
  if (!isRecord(value) || Object.keys(value).length !== jobDetailLists.length + 1) return false
  const facts = value.facts
  return isRecord(facts)
    && Object.keys(facts).length === jobDetailFields.length
    && jobDetailFields.every((key) => isJobFact(facts[key]))
    && jobDetailLists.every((key) => isEvidence(value[key], MAX_DETAIL_ITEMS))
}

export function isJobAnalysis(value: unknown): value is JobAnalysis {
  if (!isRecord(value)) return false
  const hasDetails = Object.prototype.hasOwnProperty.call(value, "details")
  return Object.keys(value).length === jobAnalysisFields.length + Number(hasDetails)
    && jobAnalysisFields.every((key) => isJobFact(value[key]))
    && (!hasDetails || isJobDetails(value.details))
}

export function hasJobEvidence(analysis: JobAnalysis): boolean {
  const details = analysis.details
  return jobAnalysisFields.some((key) => analysis[key].evidence.length > 0)
    || Boolean(details && (jobDetailFields.some((key) => details.facts[key].evidence.length > 0)
      || jobDetailLists.some((key) => details[key].length > 0)))
}

export function isJobAnalysisError(value: unknown): value is JobAnalysisError {
  return errorCodes.some((code) => code === value)
}

export function normalizeJobText(text: string): string {
  return text.normalize("NFC").replace(/\r\n?/g, "\n").trim()
}

export function isJobLink(text: string): boolean {
  return /^(?:[a-z][a-z\d+.-]*:\/\/|www\.|(?:[a-z\d-]+\.)+[a-z]{2,}\/)\S+$/i.test(text)
}
