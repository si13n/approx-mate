import { jobResultCopy } from "../i18n/jobResult"
import { jobShareCardCopy } from "../i18n/jobShareCard"
import { jobXRayCopy } from "../i18n/jobXRay"
import type { Lang } from "../types"
import type { JobAnalysis, JobDetails, JobFact } from "./jobAnalysis"
import { scoreOffer } from "./offerScore"

export function createJobShareCard(analysis: JobAnalysis & { details: JobDetails }, lang: Lang) {
  const score = scoreOffer(analysis)
  const resultCopy = jobResultCopy[lang]
  const { fields } = jobXRayCopy[lang]
  const facts: Array<[label: string, fact: JobFact]> = [
    [fields.workMode, analysis.workMode],
    [fields.contract, analysis.contract],
    [resultCopy.fields.hiring, analysis.details.facts.hiring],
  ]

  return {
    score: score.total,
    heading: resultCopy.score,
    rating: resultCopy.labels[score.label],
    description: resultCopy.scoreHelp,
    rows: facts.map(([label, fact]) => {
      const status = fact.status === "present" && !fact.evidence.length ? "not_mentioned" : fact.status
      return { label, status, text: jobShareCardCopy[lang].statuses[status] }
    }),
    url: "approxmate.me/job-xray",
  }
}

export type JobShareCardData = ReturnType<typeof createJobShareCard>
