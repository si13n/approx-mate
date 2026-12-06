import { isRecord, MAX_DETAIL_ITEMS, MAX_EVIDENCE_LENGTH, type JobAnalysis, type JobFact } from "./jobAnalysis"

export const conditionFields = ["workMode", "office", "bonus", "benefits"] as const
export type OfferConditions = Record<typeof conditionFields[number], string>
export const maxConditionLength = MAX_DETAIL_ITEMS * (MAX_EVIDENCE_LENGTH + 1)

export function readOfferConditions(value: unknown): OfferConditions {
  const source = isRecord(value) ? value : {}
  const read = (field: keyof OfferConditions) =>
    typeof source[field] === "string" ? source[field].slice(0, maxConditionLength) : ""
  return { workMode: read("workMode"), office: read("office"), bonus: read("bonus"), benefits: read("benefits") }
}

export function conditionsFromAnalysis(analysis: JobAnalysis): OfferConditions {
  const stated = (fact?: JobFact) =>
    fact?.status === "present" ? [...new Set(fact.evidence)].join("\n") : ""
  return {
    workMode: stated(analysis.workMode),
    office: stated(analysis.details?.facts.workArrangement),
    bonus: stated(analysis.details?.facts.variablePay),
    benefits: [...new Set(analysis.details?.benefits)].join("\n"),
  }
}
