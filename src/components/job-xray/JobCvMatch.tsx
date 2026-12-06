import { useEffect, useId, useRef, useState, type FormEvent } from "react"
import { cvMatchCopy } from "../../i18n/cvMatch"
import { jobResultCopy } from "../../i18n/jobResult"
import { listMatchRequirements, MAX_CV_LENGTH, requirementKinds, type CvMatchResult, type MatchRequirements } from "../../lib/cvMatch"
import { requestCvMatch } from "../../lib/cvMatchClient"
import type { JobAnalysisError } from "../../lib/jobAnalysis"
import type { Lang } from "../../types"
import { Button } from "../ui/Button"

type MatchView =
  | { type: "input" | "pending" }
  | { type: "error"; error: JobAnalysisError }
  | { type: "result"; result: CvMatchResult }

export function JobCvMatch({ requirements, lang }: { requirements: MatchRequirements; lang: Lang }) {
  const [cv, setCv] = useState("")
  const [view, setView] = useState<MatchView>({ type: "input" })
  const cvField = useRef<HTMLTextAreaElement>(null)
  const active = useRef<AbortController | null>(null)
  const fieldId = useId()
  const disclosureId = useId()
  const lengthErrorId = useId()
  const copy = cvMatchCopy[lang]
  const pending = view.type === "pending"
  const tooLong = cv.length > MAX_CV_LENGTH
  const canSubmit = !tooLong && Boolean(cv.trim())
  const terms = listMatchRequirements(requirements)

  useEffect(() => () => active.current?.abort(), [])

  function clear() {
    active.current?.abort()
    active.current = null
    setCv("")
    setView({ type: "input" })
    requestAnimationFrame(() => cvField.current?.focus())
  }

  async function compare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (active.current || !canSubmit) return
    const controller = new AbortController()
    active.current = controller
    setView({ type: "pending" })
    const result = await requestCvMatch(cv, requirements, controller.signal)
    if (controller.signal.aborted) return
    active.current = null
    if ("error" in result) {
      setView({ type: "error", error: result.error })
    } else {
      setCv("")
      setView({ type: "result", result })
    }
  }

  if (terms.length === 0) return null

  return (
    <details
      className="group rounded-panel border border-border-subtle bg-surface shadow-panel"
      onToggle={(event) => {
        if (!event.currentTarget.open) clear()
      }}
    >
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-panel px-4 py-2 text-sm font-semibold text-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary tablet:px-5 [&::-webkit-details-marker]:hidden">
        <span>{copy.trigger}</span>
        <span aria-hidden="true" className="text-lg leading-none group-open:rotate-45">+</span>
      </summary>
      <div className="border-t border-border-subtle p-4 tablet:p-5">
        {view.type === "result" ? (
          <>
            <CvMatchResultView terms={terms} result={view.result} lang={lang} />
            <Button variant="ghost" className="mt-3 -ml-4" onClick={clear}>{copy.clearResult}</Button>
          </>
        ) : (
          <form onSubmit={compare} className="grid max-w-3xl gap-2.5">
            <label className="text-sm font-semibold" htmlFor={fieldId}>{copy.cv}</label>
            <p id={disclosureId} className="text-xs leading-5 text-text-secondary">{copy.disclosure}</p>
            <textarea
              ref={cvField}
              id={fieldId}
              aria-describedby={tooLong ? `${disclosureId} ${lengthErrorId}` : disclosureId}
              aria-invalid={tooLong || undefined}
              autoComplete="off"
              spellCheck={false}
              rows={5}
              value={cv}
              readOnly={pending}
              onChange={(event) => {
                setCv(event.target.value)
                if (view.type === "error") setView({ type: "input" })
              }}
              className="w-full resize-y rounded-control border border-border-subtle bg-surface px-3 py-2 text-sm leading-6 focus-visible:outline-2 focus-visible:outline-primary"
            />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={pending || !canSubmit}>
                {view.type === "error" ? copy.retry : copy.action}
              </Button>
              <Button variant="ghost" onClick={clear} disabled={!cv}>{copy.clearCv}</Button>
            </div>
            {tooLong && <p id={lengthErrorId} role="alert" className="text-sm text-danger">{copy.errors.JOB_INPUT_TOO_LONG}</p>}
            {pending && <p role="status" className="text-sm text-text-secondary">{copy.pending}</p>}
            {view.type === "error" && <p role="alert" className="text-sm text-danger">{copy.errors[view.error] ?? copy.errors.AI_UNAVAILABLE}</p>}
          </form>
        )}
      </div>
    </details>
  )
}

function CvMatchResultView({ terms, result, lang }: {
  terms: ReturnType<typeof listMatchRequirements>
  result: CvMatchResult
  lang: Lang
}) {
  const title = useRef<HTMLHeadingElement>(null)
  const copy = cvMatchCopy[lang]
  const rows = result.matches
    .slice().sort((a, b) => a.requirementIndex - b.requirementIndex)
    .map((match) => ({ ...terms[match.requirementIndex], match }))
  const required = rows.filter(({ kind }) => kind === "required")
  const verdict = required.length === 0 ? "preferredOnly"
    : required.every(({ match }) => match.status === "confirmed") ? "supported"
    : required.some(({ match }) => match.status !== "not_shown") ? "mixed" : "limited"
  const questions = required
    .filter(({ match }) => match.status !== "confirmed")
    .slice(0, 3)
    .map(({ text }) => copy.clarify(text))
  questions.push(...copy.fallbackQuestions.slice(0, Math.max(0, 2 - questions.length)))

  useEffect(() => { title.current?.focus() }, [])

  return (
    <div className="grid gap-4">
      <div className="rounded-card bg-primary-subtle p-3 tablet:p-4">
        <h3 ref={title} tabIndex={-1}>{copy.title}</h3>
        <p className="mt-1 text-sm leading-6">{copy.verdict[verdict]}</p>
      </div>
      <div className="grid gap-4 tablet:grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))]">
        {requirementKinds.map((kind) => {
          const group = rows.filter((row) => row.kind === kind)
          if (group.length === 0) return null
          return (
            <div key={kind} className="min-w-0">
              <h4 className="text-sm font-semibold">{jobResultCopy[lang].lists[kind]}</h4>
              <ul className="mt-2 space-y-2">
                {group.map(({ text, match }) => (
                  <li key={match.requirementIndex} className="rounded-card border border-border-subtle p-3 text-sm leading-5">
                    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${match.status === "confirmed" ? "bg-contract-uop" : "bg-surface-subtle"}`}>
                      {copy.statuses[match.status]}
                    </span>
                    <p className="mt-1 break-words font-medium" dir="auto">{text}</p>
                    {match.evidence && <blockquote className="mt-1 break-words border-l border-border-strong pl-2 text-text-secondary" dir="auto">{match.evidence}</blockquote>}
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>
      <div>
        <h4 className="text-sm font-semibold">{copy.questions}</h4>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-5 text-text-secondary">
          {questions.map((question) => <li className="break-words" key={question}>{question}</li>)}
        </ul>
      </div>
    </div>
  )
}
