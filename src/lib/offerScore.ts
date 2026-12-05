import type { JobAnalysis, JobFact } from "./jobAnalysis"

export const scoreCategories = ["compensation", "role", "conditions", "transparency", "consistency"] as const
type ScoreCategory = typeof scoreCategories[number]

const maximums: Record<ScoreCategory, number> = {
  compensation: 30, role: 25, conditions: 20, transparency: 15, consistency: 10,
}

const confirmed = (fact?: JobFact) => fact?.status === "present" && fact.evidence.length > 0
const points = (condition: boolean, weight: number) => condition ? weight : 0

export function scoreLabel(total: number) {
  if (total >= 85) return "veryClear"
  if (total >= 70) return "clear"
  if (total >= 50) return "partial"
  if (total >= 30) return "limited"
  return "veryLimited"
}

export function scoreOffer(analysis: JobAnalysis) {
  const details = analysis.details
  const facts = details?.facts
  const salary = confirmed(analysis.salary)
  const workMode = confirmed(analysis.workMode)
  const coreFacts = [analysis.salary, analysis.contract, analysis.workMode, analysis.location]
  const otherTerms = [facts?.variablePay, facts?.workArrangement, facts?.hours, facts?.start, facts?.hiring]
  const deductions = [...coreFacts, ...otherTerms].reduce((sum, fact) => {
    if (!fact?.evidence.length) return sum
    if (fact.status === "conflict") return sum + 3
    return sum + points(fact.status === "ambiguous", 1)
  }, 0)
  const onSite = workMode && analysis.workMode.evidence.some((quote) => /\b(?:on.?site|stacjonarn\w*)\b/i.test(quote))
  const breakdown = {
    compensation: points(salary, 10)
      + points(salary && confirmed(facts?.salaryCurrencyPeriod), 5)
      + points(salary && confirmed(facts?.salaryBasis), 5)
      + points(confirmed(analysis.contract), 5)
      + points(confirmed(facts?.variablePay), 5),
    role: points(Boolean(details?.responsibilities.length), 8)
      + points(Boolean(details?.required.length) || confirmed(facts?.experience), 7)
      + points(confirmed(facts?.seniority) || confirmed(facts?.experience), 5)
      + points(Boolean(details?.required.length && details.preferred.length), 5),
    conditions: points(confirmed(analysis.location), 3) + points(workMode, 4)
      + points(onSite || confirmed(facts?.workArrangement), 4)
      + points(confirmed(facts?.hours), 4)
      + points(Boolean(details?.benefits.length), 5),
    transparency: points(confirmed(analysis.company), 4)
      + points(confirmed(facts?.team), 4)
      + points(confirmed(facts?.hiring), 4)
      + points(confirmed(facts?.start), 3),
    consistency: Math.max(0, maximums.consistency - deductions),
  }
  const categories = scoreCategories.map((key) => ({ key, score: breakdown[key], max: maximums[key] }))
  const total = categories.reduce((sum, category) => sum + category.score, 0)
  const gap = categories.reduce((largest, category) =>
    category.max - category.score > largest.max - largest.score ? category : largest,
  )
  return { total, label: scoreLabel(total), categories, largestGap: gap.score < gap.max ? gap.key : undefined } as const
}
