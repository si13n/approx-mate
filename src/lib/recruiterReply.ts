import { recruiterReplyCopy } from "../i18n/recruiterReply"
import { translations } from "../i18n/translations"
import type { Lang } from "../types"
import type { JobAnalysis, JobFact } from "./jobAnalysis"
import { isJobAmountKind, readCompensationAmount, type ConfirmedJobOffer, type JobAmountKind } from "./jobOfferHandoff"
import { quotedSalaryAmounts, quotedSalaryRange } from "./jobSalaryAmounts"

type ReplyAmount = NonNullable<ReturnType<typeof readCompensationAmount>> & { amountKind: JobAmountKind }

export function readReplyTarget(amount: string, currency: string, period: string, amountKind: string): ReplyAmount | undefined {
  const terms = readCompensationAmount({ amount: Number(amount), currency, period })
  if (terms && terms.amount >= 0.01 && isJobAmountKind(amountKind)) return { ...terms, amountKind }
}

function formatCompensation(amount: ReplyAmount, lang: Lang): string {
  const copy = recruiterReplyCopy[lang]
  const number = amount.amount.toLocaleString(translations[lang].locale, { maximumFractionDigits: 2 })
  return `${number} ${amount.currency} ${copy.period[amount.period]} (${copy.amountKind[amount.amountKind]})`
}

function hasEvidence(fact: JobFact | undefined) {
  return fact?.status === "present" && fact.evidence.length > 0
}

export function clarifyRecruiterReply(analysis: JobAnalysis, lang: Lang, offer?: ConfirmedJobOffer): string {
  const copy = recruiterReplyCopy[lang]
  if (offer) return `${copy.greeting}\n\n${copy.confirmedTerms(formatCompensation(offer, lang), offer.contract)}`

  const salary = hasEvidence(analysis.salary) && quotedSalaryAmounts(analysis.salary.evidence).length > 0
  const range = salary ? quotedSalaryRange(analysis.salary.evidence) : undefined
  const facts = analysis.details?.facts
  const questions = [
    range ? copy.publishedRange(range) : !salary ? copy.range : "",
    !hasEvidence(facts?.salaryCurrencyPeriod) ? copy.currencyPeriod : "",
    !hasEvidence(facts?.salaryBasis) ? copy.basis : "",
    !hasEvidence(analysis.contract) ? copy.contract : "",
  ].filter(Boolean)
  return `${copy.greeting}\n\n${questions.length ? questions.join(" ") : copy.listedTerms}`
}

export function negotiateRecruiterReply(target: ReplyAmount, lang: Lang, offer?: ConfirmedJobOffer): string {
  const copy = recruiterReplyCopy[lang]
  const ask = copy.ask(formatCompensation(target, lang))
  const body = offer ? `${copy.currentOffer(formatCompensation(offer, lang), offer.contract)} ${ask}` : ask
  return `${copy.greeting}\n\n${body}`
}
