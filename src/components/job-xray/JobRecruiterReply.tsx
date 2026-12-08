import { useId, useRef, useState, type FormEvent } from "react"
import { jobResultCopy } from "../../i18n/jobResult"
import { jobXRayCopy } from "../../i18n/jobXRay"
import { recruiterReplyCopy } from "../../i18n/recruiterReply"
import { translations } from "../../i18n/translations"
import type { JobAnalysis } from "../../lib/jobAnalysis"
import { jobAmountKinds, jobOfferCurrencies, jobOfferPeriods, type ConfirmedJobOffer } from "../../lib/jobOfferHandoff"
import { clarifyRecruiterReply, negotiateRecruiterReply, readReplyTarget } from "../../lib/recruiterReply"
import type { Lang } from "../../types"
import { Button } from "../ui/Button"

const field = "min-h-11 w-full min-w-0 rounded-control border border-border-strong bg-surface px-3 text-base focus-visible:outline-2 focus-visible:outline-primary tablet:text-sm"
const label = "grid min-w-0 content-start gap-1.5 text-sm font-medium"
const intents = ["clarify", "negotiate"] as const
type ReplyIntent = typeof intents[number]
type Draft = { template: string; text: string }

function recruiterQuestions(analysis: JobAnalysis, lang: Lang): string[] {
  const facts = analysis.details?.facts
  if (!facts) return []

  const resultCopy = jobResultCopy[lang]
  return [
    ...(analysis.salary.status !== "present" || facts.salaryCurrencyPeriod.status !== "present" || facts.salaryBasis.status !== "present" ? [resultCopy.questions.salary] : []),
    ...(analysis.contract.status !== "present" ? [resultCopy.questions.contract] : []),
    ...(analysis.workMode.status !== "present" ? [resultCopy.questions.workMode] : []),
    ...(analysis.location.status !== "present" ? [resultCopy.questions.location] : []),
    ...(facts.workArrangement.status !== "present" && analysis.workMode.status === "present"
      && !analysis.workMode.evidence.some((quote) => /\b(?:on.?site|stacjonarn\w*)\b/i.test(quote)) ? [resultCopy.questions.workArrangement] : []),
    ...(facts.hours.status !== "present" ? [resultCopy.questions.hours] : []),
    ...(facts.hiring.status !== "present" ? [resultCopy.questions.hiring] : []),
  ].slice(0, 5)
}

export function JobRecruiterReply({ analysis, offer, lang }: {
  analysis: JobAnalysis
  offer?: ConfirmedJobOffer
  lang: Lang
}) {
  const copy = recruiterReplyCopy[lang]
  const offerCopy = jobXRayCopy[lang].offer
  const t = translations[lang]
  const questions = recruiterQuestions(analysis, lang)
  const [intent, setIntent] = useState<ReplyIntent>("clarify")
  const [amount, setAmount] = useState("")
  const [currencyChoice, chooseCurrency] = useState<string>()
  const [periodChoice, choosePeriod] = useState<string>()
  const [kindChoice, chooseKind] = useState<string>()
  const [drafts, setDrafts] = useState<Partial<Record<ReplyIntent, Draft>>>({})
  const [copyStatus, setCopyStatus] = useState<{ text: string; ok: boolean }>()
  const messageField = useRef<HTMLTextAreaElement>(null)
  const intentGroup = useId()
  const messageId = useId()
  const questionsId = useId()
  const actionId = useId()

  const currency = currencyChoice ?? offer?.currency ?? ""
  const period = periodChoice ?? offer?.period ?? ""
  const kind = kindChoice ?? offer?.amountKind ?? ""
  const target = readReplyTarget(amount, currency, period, kind)
  const template = intent === "clarify"
    ? clarifyRecruiterReply(analysis, lang, offer)
    : target && negotiateRecruiterReply(target, lang, offer)
  const draft = drafts[intent]
  const activeDraft = draft?.template === template ? draft : undefined
  const feedback = copyStatus?.text === activeDraft?.text ? copyStatus : undefined

  function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!template || activeDraft) return
    setDrafts((current) => ({ ...current, [intent]: { template, text: template } }))
    setCopyStatus(undefined)
    requestAnimationFrame(() => messageField.current?.focus())
  }

  async function copyMessage(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopyStatus({ text, ok: true })
    } catch {
      setCopyStatus({ text, ok: false })
    }
  }

  return (
    <section aria-labelledby={questions.length ? questionsId : actionId} className="rounded-panel border border-border-subtle bg-surface shadow-panel">
      {questions.length > 0 && (
        <div className="p-4 tablet:p-5">
          <h3 id={questionsId} className="font-display text-base font-semibold tracking-tight text-text-primary">
            {jobResultCopy[lang].questionsTitle}
          </h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-5 text-text-secondary">
            {questions.map((question) => <li key={question}>{question}</li>)}
          </ul>
        </div>
      )}
      <details className={questions.length ? "group border-t border-border-subtle" : "group"}>
        <summary className={`flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-b-panel bg-tertiary-subtle px-4 py-3 font-display text-base font-semibold text-text-primary group-open:rounded-b-none hover:text-tertiary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary tablet:px-5 [&::-webkit-details-marker]:hidden ${questions.length ? "" : "rounded-t-panel"}`}>
          <span id={actionId}>{copy.action}</span>
          <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface text-tertiary">
            <span className="size-2 -translate-y-0.5 rotate-45 border-r-2 border-b-2 border-current group-open:translate-y-0.5 group-open:rotate-225" />
          </span>
        </summary>
        <div className={`grid items-start gap-4 border-t border-border-subtle p-4 tablet:p-5 ${activeDraft ? "desktop:grid-cols-[minmax(0,4fr)_minmax(0,5fr)] desktop:gap-6" : ""}`}>
          <form onSubmit={generate} className="grid min-w-0 max-w-lg gap-4">
            <fieldset className="min-w-0">
              <legend className="mb-2 text-sm font-medium">{copy.intent}</legend>
              <div className="grid gap-2 min-[23rem]:grid-cols-2">
                {intents.map((choice) => (
                  <label key={choice} className="flex min-h-12 min-w-0 cursor-pointer items-center gap-2 rounded-control border border-border-subtle px-3 py-2 text-sm font-medium has-checked:border-primary-border has-checked:bg-primary-subtle hover:border-primary-border">
                    <input type="radio" name={intentGroup} checked={intent === choice} onChange={() => setIntent(choice)} className="size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" />
                    <span>{copy[choice]}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            {intent === "negotiate" && (
              <div className="grid grid-cols-2 gap-x-3 gap-y-4">
                <label className={`${label} col-span-2`}>
                  {copy.target}
                  <input className={field} type="number" inputMode="decimal" min="0.01" step="0.01" value={amount} required onChange={(event) => setAmount(event.target.value)} />
                </label>
                <label className={label}>
                  {t.currency}
                  <select className={field} value={currency} required onChange={(event) => chooseCurrency(event.target.value)}>
                    <option value="">{offerCopy.select}</option>
                    {jobOfferCurrencies.map((option) => <option key={option}>{option}</option>)}
                  </select>
                </label>
                <label className={label}>
                  {t.salaryPeriodLabel}
                  <select className={field} value={period} required onChange={(event) => choosePeriod(event.target.value)}>
                    <option value="">{offerCopy.select}</option>
                    {jobOfferPeriods.map((option) => <option key={option} value={option}>{t.salaryPeriod[option]}</option>)}
                  </select>
                </label>
                <label className={`${label} col-span-2`}>
                  {offerCopy.amountKind}
                  <select className={field} value={kind} required onChange={(event) => chooseKind(event.target.value)}>
                    <option value="">{offerCopy.select}</option>
                    {jobAmountKinds.map((option) => <option key={option} value={option}>{offerCopy[option]}</option>)}
                  </select>
                </label>
              </div>
            )}
            {!activeDraft && <Button className="w-full tablet:w-fit" type="submit" disabled={!template}>{copy.generate}</Button>}
          </form>
          {activeDraft && (
            <div className="grid min-w-0 gap-3 rounded-card border border-border-subtle bg-surface-subtle p-3 tablet:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor={messageId} className="min-w-0 text-sm font-semibold">{copy.message}</label>
                <Button variant="secondary" disabled={!activeDraft.text.trim()} onClick={() => void copyMessage(activeDraft.text)}>
                  {feedback?.ok ? t.copied : t.copyMessage}
                </Button>
              </div>
              <textarea
                ref={messageField}
                id={messageId}
                className={`${field} resize-y py-3 leading-6`}
                rows={6}
                value={activeDraft.text}
                onChange={(event) => {
                  const text = event.target.value
                  setDrafts((current) => ({ ...current, [intent]: { ...activeDraft, text } }))
                  setCopyStatus(undefined)
                }}
              />
              {feedback && (feedback.ok
                ? <p role="status" className="sr-only">{t.copied}</p>
                : <p role="alert" className="text-sm text-danger">{copy.copyFailed}</p>)}
            </div>
          )}
        </div>
      </details>
    </section>
  )
}
