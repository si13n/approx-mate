import { PageHero } from "../components/PageHero"
import jobIcon from "../assets/recommendations/job-xray.svg"
import { useRef, useState, type FormEvent } from "react"
import { Footer } from "../components/Footer"
import { Header } from "../components/Header"
import { JobXRayPreview } from "../components/job-xray/JobXRayPreview"
import { JobXRayResult } from "../components/job-xray/JobXRayResult"
import { RecommendedNext } from "../components/RecommendedNext"
import { Button } from "../components/ui/Button"
import { jobXRayCopy } from "../i18n/jobXRay"
import { translations } from "../i18n/translations"
import { useLanguage } from "../lib/useLanguage"
import { trackJobXRayEvent } from "../lib/analytics"
import { jobSourceErrors, MAX_JOB_TEXT_LENGTH, type JobAnalysis, type JobAnalysisError } from "../lib/jobAnalysis"
import { requestJobAnalysis } from "../lib/jobAnalysisClient"
import "./JobXRayPage.css"

type View =
  | { type: "idle" | "sample" | "pending" }
  | { type: "error"; error: JobAnalysisError; sourceUrl?: string }
  | { type: "result"; analysis: JobAnalysis; sourceUrl?: string }

export function JobXRayPage() {
  const [lang, changeLanguage] = useLanguage()
  const [jobSource, setJobSource] = useState("")
  const [view, setView] = useState<View>({ type: "idle" })
  const inFlight = useRef(false)
  const sourceField = useRef<HTMLTextAreaElement>(null)
  const t = translations[lang]
  const copy = jobXRayCopy[lang]
  const pending = view.type === "pending"
  const sample = view.type === "sample"
  const pasteFallback = view.type === "error" && (view.error === "JOB_INPUT_UNSUPPORTED" || jobSourceErrors.some((error) => error === view.error))

  async function handleAnalyze(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (inFlight.current || !jobSource.trim()) return

    inFlight.current = true
    setView({ type: "pending" })
    try {
      const result = await requestJobAnalysis(jobSource)
      setView("analysis" in result
        ? { type: "result", analysis: result.analysis, sourceUrl: result.sourceUrl }
        : { type: "error", error: result.error, sourceUrl: result.sourceUrl })
      if ("analysis" in result) trackJobXRayEvent("job_xray_analysis_completed")
    } finally {
      inFlight.current = false
    }
  }

  return (
    <div data-dialog-background className="xray-page flex min-h-screen flex-col bg-page pb-[25px] text-content desktop:pb-[46px]" lang={lang === "ua" ? "uk" : lang}>
      <Header
        lang={lang}
        t={t}
        activePage="job-xray"
        onHome={() => { window.location.href = "/" }}
        onLanguageChange={changeLanguage}
      />

      <main className="mx-auto w-[calc(100%-48px)] max-w-[1296px] flex-1 desktop:w-[calc(100%-144px)] desktop:px-6">
        <section className="pt-8 desktop:pt-11" aria-labelledby="job-xray-heading">
          <PageHero id="job-xray-heading" title={t.jobXRayHeadline} shortTitle={t.jobXRayHeadlineShort} icon={jobIcon} tone="purple" />
          <form className="mt-5 desktop:mt-6" onSubmit={handleAnalyze}>
            <div className="flex flex-col gap-2 rounded-2xl border border-border-subtle bg-surface p-2.5 focus-within:border-primary min-[640px]:flex-row min-[640px]:items-center desktop:p-3">
              <label className="sr-only" htmlFor="job-xray-source">{copy.placeholder}</label>
              <textarea
                id="job-xray-source"
                ref={sourceField}
                rows={1}
                maxLength={MAX_JOB_TEXT_LENGTH}
                value={jobSource}
                readOnly={pending}
                onBlur={(event) => { event.currentTarget.scrollTop = 0 }}
                onChange={(event) => {
                  setJobSource(event.target.value)
                  if (view.type === "error" || view.type === "result") setView({ type: "idle" })
                }}
                placeholder={copy.placeholder}
                aria-describedby="job-xray-disclosure"
                className="h-11 w-full min-w-0 resize-none rounded-lg border-y-[12px] border-transparent bg-transparent px-2 text-base leading-5 text-text-primary outline-none placeholder:text-text-secondary min-[640px]:flex-1"
              />
              <Button type="submit" variant="dark" disabled={pending || !jobSource.trim()} className="shrink-0 self-end">
                <span aria-hidden="true">✦</span>
                {view.type === "error" ? copy.retry : t.analyzeOffer}
              </Button>
            </div>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3">
              <p id="job-xray-disclosure" className="text-xs leading-5 text-text-secondary">{copy.disclosure}</p>
              {(view.type === "idle" || view.type === "error" || sample) && (
                <Button variant="ghost" onClick={() => setView({ type: sample ? "idle" : "sample" })} className="-ml-4 tablet:ml-0">
                  {sample ? copy.hideSample : copy.showSample}
                </Button>
              )}
            </div>
          </form>
        </section>

        {pending && <p className="mt-4 text-sm text-text-secondary" role="status">{copy.loading}</p>}
        {view.type === "error" && (
          <div className="mt-4">
            <p className="text-sm text-danger" role="alert">{copy.errors[view.error]}</p>
            {pasteFallback && (
              <div className="mt-1 flex flex-wrap items-center gap-x-3">
                {view.sourceUrl && (
                  <a href={view.sourceUrl} target="_blank" rel="noreferrer" className="min-h-8 rounded-control py-2 text-[13px] font-semibold text-action underline focus-visible:outline-2 focus-visible:outline-primary">
                    {copy.original}
                  </a>
                )}
                <Button variant="ghost" size="sm" className={view.sourceUrl ? undefined : "-ml-3"} onClick={() => {
                  sourceField.current?.focus()
                  sourceField.current?.select()
                }}>
                  {copy.pasteText}
                </Button>
              </div>
            )}
          </div>
        )}
        {sample && (
          <div className="mt-4">
            <p className="text-sm font-semibold">{copy.sample}</p>
            <p className="text-xs text-text-secondary">{copy.sampleNote}</p>
            <JobXRayPreview lang={lang} />
          </div>
        )}
        {view.type === "result" && <JobXRayResult analysis={view.analysis} sourceUrl={view.sourceUrl} lang={lang} />}

        <RecommendedNext page="job-xray" lang={lang} />
      </main>

      <Footer t={t} />
    </div>
  )
}
