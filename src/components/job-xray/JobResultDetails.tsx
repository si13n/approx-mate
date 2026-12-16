import type { ReactNode } from "react"
import { jobResultCopy } from "../../i18n/jobResult"
import { jobXRayCopy } from "../../i18n/jobXRay"
import { jobDetailFields, type JobAnalysis, type JobDetails } from "../../lib/jobAnalysis"
import { jobClarifications } from "../../lib/jobClarifications"
import { scoreOffer } from "../../lib/offerScore"
import type { Lang } from "../../types"

const panel = "min-w-0 rounded-panel border border-border-subtle bg-surface p-4 shadow-panel tablet:p-5"
const title = "font-display text-base font-semibold tracking-tight text-text-primary"

function QuoteList({ items }: { items: string[] }) {
  return (
    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-5 text-text-secondary">
      {items.map((quote) => <li key={quote} className="break-words" dir="auto">{quote}</li>)}
    </ul>
  )
}

export function JobResultOverview({ analysis, lang, children }: { analysis: JobAnalysis; lang: Lang; children: ReactNode }) {
  const copy = jobResultCopy[lang]
  const baseCopy = jobXRayCopy[lang]
  const score = scoreOffer(analysis)
  const clarifications = jobClarifications(analysis)
  const facts = ["salary", "contract", "workMode", "location"] as const
  const quotes = facts.flatMap((field) => {
    const fact = analysis[field]
    return fact.status === "present" && !clarifications.some((item) => item.field === field)
      ? fact.evidence.slice(0, 1) : []
  })
  const benefit = analysis.details?.benefits[0]
  if (benefit) quotes.splice(2, 0, benefit)
  const summary = [...new Set(quotes)].slice(0, 3)
  const clarificationLabels = { ...baseCopy.fields, ...copy.fields, salary: copy.payDetails }

  return (
    <div className="grid gap-3 tablet:grid-cols-3">
      <section className={panel} aria-labelledby="offer-score-heading">
        <h3 id="offer-score-heading" className={title}>{copy.score}</h3>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
          <strong className="font-display text-4xl font-bold tabular-nums tracking-tight text-accent-purple">{score.total}</strong>
          <span className="text-sm text-text-secondary">/ 100 · {copy.labels[score.label]}</span>
        </p>
        <div className="mt-3 h-1.5 rounded-full bg-border" aria-hidden="true">
          <div className="h-full rounded-full bg-accent-purple" style={{ width: `${score.total}%` }} />
        </div>
        <p className="mt-3 text-sm text-text-secondary">{copy.scoreHelp}</p>
        <details className="mt-3 text-sm">
          <summary className="w-fit cursor-pointer rounded-control font-semibold text-action focus-visible:outline-2 focus-visible:outline-primary">{copy.breakdown}</summary>
          <dl className="mt-2 grid gap-1.5">
            {score.categories.map(({ key, score, max }) => (
              <div key={key} className="flex items-baseline justify-between gap-2">
                <dt className="text-text-secondary">{copy.categories[key]}</dt>
                <dd className="shrink-0 font-medium tabular-nums">{score} / {max}</dd>
              </div>
            ))}
          </dl>
          {score.largestGap && <p className="mt-2 text-xs text-text-secondary">{copy.biggestGap(copy.categories[score.largestGap])}</p>}
        </details>
      </section>
      <section className={`${panel} bg-contract-uop`} aria-labelledby="offer-summary-heading">
        <h3 id="offer-summary-heading" className={title}>{copy.summary}</h3>
        {summary.length > 0 && (
          <div className="mt-3">
            <h4 className="text-sm font-semibold">{copy.stated}</h4>
            <QuoteList items={summary} />
          </div>
        )}
        {clarifications.length > 0 && (
          <div className="mt-3">
            <h4 className="text-sm font-semibold">{copy.toClarify}</h4>
            <dl className="mt-2 space-y-1.5 text-sm leading-5">
              {clarifications.map(({ field, status }) => (
                <div key={field} className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <dt>{clarificationLabels[field]}</dt>
                  <dd className="text-text-secondary">{baseCopy.statuses[status]}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </section>
      {children}
    </div>
  )
}

export function JobResultDetails({ analysis, details, lang }: { analysis: JobAnalysis; details: JobDetails; lang: Lang }) {
  const copy = jobResultCopy[lang]
  const baseCopy = jobXRayCopy[lang]
  const facts = details.facts
  const context = jobDetailFields.flatMap((key) =>
    key === "salaryCurrencyPeriod" || key === "salaryBasis" || !facts[key].evidence.length ? [] : [key],
  )
  const conflicts = [...new Set([...Object.values(facts), analysis.salary, analysis.contract, analysis.workMode, analysis.location]
    .flatMap((fact) => fact.status === "conflict" ? fact.evidence : []))]

  return (
    <>
      {context.length > 0 && (
        <section className={panel} aria-labelledby="offer-context-heading">
          <h3 id="offer-context-heading" className={title}>{copy.context}</h3>
          <dl className="mt-3 grid gap-4 tablet:grid-cols-2 desktop:grid-cols-3">
            {context.map((key) => (
              <div key={key} className="min-w-0">
                <dt className="text-sm font-semibold">{copy.fields[key]}</dt>
                <dd>
                  {facts[key].status !== "present" && <p className="mt-1 text-xs text-text-secondary">{baseCopy.statuses[facts[key].status]}</p>}
                  <QuoteList items={facts[key].evidence} />
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <div className="grid gap-3 tablet:grid-cols-2">
        {(details.required.length > 0 || details.preferred.length > 0) && (
          <section className={panel} aria-labelledby="offer-qualifications-heading">
            <h3 id="offer-qualifications-heading" className={title}>{copy.qualifications}</h3>
            {(["required", "preferred"] as const).map((key) => details[key].length > 0 && (
              <div className="mt-3" key={key}>
                <h4 className="text-sm font-semibold">{copy.lists[key]}</h4>
                <QuoteList items={details[key]} />
              </div>
            ))}
          </section>
        )}
        {(["responsibilities", "benefits", "risks"] as const).map((key) => details[key].length > 0 && (
          <section className={panel} aria-labelledby={`offer-${key}-heading`} key={key}>
            <h3 id={`offer-${key}-heading`} className={title}>{copy.lists[key]}</h3>
            <QuoteList items={details[key]} />
          </section>
        ))}
        {conflicts.length > 0 && (
          <section className={`${panel} bg-contract-b2b`} aria-labelledby="offer-conflicts-heading">
            <h3 id="offer-conflicts-heading" className={title}>{copy.contradictions}</h3>
            <QuoteList items={conflicts} />
          </section>
        )}
      </div>
    </>
  )
}
