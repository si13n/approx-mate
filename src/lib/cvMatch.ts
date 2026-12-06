import { isRecord, MAX_DETAIL_ITEMS, MAX_EVIDENCE_LENGTH, type JobDetails } from "./jobAnalysis"

export const MAX_CV_LENGTH = 16_000
export const requirementKinds = ["required", "preferred"] as const
export type RequirementKind = typeof requirementKinds[number]
export const cvMatchStatuses = ["confirmed", "related", "not_shown"] as const
export type CvMatchStatus = typeof cvMatchStatuses[number]

export interface CvMatch {
  requirementIndex: number
  status: CvMatchStatus
  evidence: string
}

export type MatchRequirements = Pick<JobDetails, RequirementKind>
export type CvMatchResult = { matches: CvMatch[] }

export function isMatchRequirements(value: unknown): value is MatchRequirements {
  return isRecord(value) && requirementKinds.every((kind) => {
    const terms: unknown = value[kind]
    return Array.isArray(terms) && terms.length <= MAX_DETAIL_ITEMS
      && terms.every((term) => typeof term === "string" && term.trim().length > 0 && term.length <= MAX_EVIDENCE_LENGTH)
  })
}

export function listMatchRequirements(requirements: MatchRequirements) {
  const seen = new Set<string>()
  return requirementKinds.flatMap((kind) => requirements[kind].flatMap((term) => {
    const text = term.trim()
    if (seen.has(text)) return []
    seen.add(text)
    return [{ kind, text }]
  }))
}

export function isCvMatchResult(value: unknown, count: number): value is CvMatchResult {
  if (!isRecord(value) || Object.keys(value).length !== 1 || !Array.isArray(value.matches) || value.matches.length !== count) return false
  const seen = new Set<number>()
  return value.matches.every((match: unknown) => {
    if (!isRecord(match) || Object.keys(match).length !== 3) return false
    const index = match.requirementIndex
    if (typeof index !== "number" || !Number.isInteger(index) || index < 0 || index >= count || seen.has(index)) return false
    if (!cvMatchStatuses.some((status) => status === match.status)
      || typeof match.evidence !== "string" || match.evidence.length > MAX_EVIDENCE_LENGTH) return false
    seen.add(index)
    return true
  })
}
