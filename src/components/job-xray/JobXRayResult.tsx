import { useState } from "react"
import { jobXRayCopy } from "../../i18n/jobXRay"
import type { JobAnalysis } from "../../lib/jobAnalysis"
import type { ConfirmedJobOffer } from "../../lib/jobOfferHandoff"
import { conditionsFromAnalysis } from "../../lib/offerConditions"
import type { Lang } from "../../types"
import { JobResultDetails, JobResultOverview } from "./JobResultDetails"
import { JobOfferConfirmation } from "./JobOfferConfirmation"
import { JobShareCard } from "./JobShareCard"
import { JobCvMatch } from "./JobCvMatch"
import { JobRecruiterReply } from "./JobRecruiterReply"

const terms = ["salary", "contract", "workMode", "location"] as const

export function JobXRayResult({ analysis, sourceUrl, lang }: { analysis: JobAnalysis; sourceUrl?: string; lang: Lang }) {
  const [replyOffer, setReplyOffer] = useState<ConfirmedJobOffer>()
  const copy = jobXRayCopy[lang]
  const title = analysis.title.status === "present" ? analysis.title.evidence[0] : undefined
  const company = analysis.company.status === "present" ? analysis.company.evidence[0] : undefined
  const gaps = terms.filter((field) => analysis[field].status !== "present")

  return (
    <section className="xray-results" aria-labelledby="xray-analysis-heading">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 id="xray-analysis-heading" className="break-words font-display text-[24px] font-bold leading-tight desktop:text-[32px]">
            {title ?? copy.result}
          </h2>
          {company && <p className="mt-1 break-words text-sm text-text-secondary">{company}</p>}
        </div>
        {sourceUrl && (
          <a className="text-sm font-medium text-action underline underline-offset-2" href={sourceUrl} target="_blank" rel="noreferrer">
            {copy.original}
          </a>
        )}
      </div>
      {analysis.details && (
        <>
          <JobResultOverview analysis={analysis} lang={lang} />
          <JobShareCard analysis={analysis} details={analysis.details} lang={lang} />
          <JobCvMatch requirements={analysis.details} lang={lang} />
        </>
      )}
      <dl className="grid gap-3 tablet:grid-cols-2">
        {terms.map((field) => {
          const { status, evidence } = analysis[field]
          const tone = field === "salary" ? "bg-contract-b2b" : "bg-surface"
          return (
            <div key={field} className={`min-w-0 rounded-card border border-border-subtle p-4 desktop:p-5 ${tone}`}>
              <dt className="text-sm font-semibold">{copy.fields[field]}</dt>
              <dd className="mt-1">
                {status !== "present" && (
                  <p className={`text-sm ${status === "conflict" ? "font-medium text-text-primary" : "text-text-secondary"}`}>
                    {copy.statuses[status]}
                  </p>
                )}
                {evidence.map((quote) => (
                  <blockquote key={quote} className="mt-1 break-words border-l border-border-strong pl-2 text-sm leading-6" dir="auto">
                    {quote}
                  </blockquote>
                ))}
              </dd>
            </div>
          )
        })}
      </dl>
      <JobOfferConfirmation evidence={analysis.salary.evidence} conditions={conditionsFromAnalysis(analysis)} lang={lang} replyOffer={replyOffer} onConfirm={setReplyOffer} />
      <JobRecruiterReply analysis={analysis} offer={replyOffer} lang={lang} />
      {analysis.details && <JobResultDetails analysis={analysis} details={analysis.details} lang={lang} />}
      {gaps.length > 0 && (
        <section className="rounded-card bg-contract-uop p-4" aria-labelledby="xray-gaps-heading">
          <h3 id="xray-gaps-heading">{copy.gaps}</h3>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-secondary">
            {gaps.map((field) => <li key={field}>{copy.fields[field]}</li>)}
          </ul>
        </section>
      )}
    </section>
  )
}
