import type { JobAnalysis, JobFactStatus } from "./jobAnalysis"

export type JobClarificationField = "salary" | "contract" | "workMode" | "location" | "workArrangement" | "hours" | "hiring"

type ClarificationStatus = Exclude<JobFactStatus, "present">
const clarificationStatuses: readonly ClarificationStatus[] = ["conflict", "ambiguous", "not_mentioned"]

export function jobClarifications(analysis: JobAnalysis) {
  const facts = analysis.details?.facts
  if (!facts) return []

  const checks: [JobClarificationField, JobFactStatus][] = [
    ["contract", analysis.contract.status],
    ["workMode", analysis.workMode.status],
    ["location", analysis.location.status],
  ]
  const pay = [analysis.salary.status, facts.salaryCurrencyPeriod.status, facts.salaryBasis.status]
  const payStatus = clarificationStatuses.find((status) => pay.includes(status))
  if (payStatus) checks.unshift(["salary", payStatus])

  if (analysis.workMode.status === "present"
    && !analysis.workMode.evidence.some((quote) => /\b(?:on.?site|stacjonarn\w*)\b/i.test(quote))) {
    checks.push(["workArrangement", facts.workArrangement.status])
  }
  checks.push(["hours", facts.hours.status], ["hiring", facts.hiring.status])

  return checks.flatMap(([field, status]) => status === "present" ? [] : [{ field, status }]).slice(0, 5)
}
