import { useEffect, useId, useMemo, useState } from "react"
import { jobShareCardCopy } from "../../i18n/jobShareCard"
import { translations } from "../../i18n/translations"
import { trackJobXRayEvent } from "../../lib/analytics"
import type { JobAnalysis, JobDetails } from "../../lib/jobAnalysis"
import { createJobShareCard, type JobShareCardData } from "../../lib/jobShareCard"
import { renderJobShareCard } from "../../lib/renderJobShareCard"
import type { Lang } from "../../types"
import { Button } from "../ui/Button"
import { Dialog } from "../ui/Dialog"
import { IconButton } from "../ui/IconButton"

type Preview = { status: "loading" | "error" } | { status: "ready"; url: string }

export function JobShareCard({ analysis, details, lang }: { analysis: JobAnalysis; details: JobDetails; lang: Lang }) {
  const [open, setOpen] = useState(false)
  const card = useMemo(() => createJobShareCard({ ...analysis, details }, lang), [analysis, details, lang])
  const titleId = useId()
  const descriptionId = useId()
  const copy = jobShareCardCopy[lang]

  return (
    <>
      <button type="button" aria-haspopup="dialog"
        className="group relative isolate flex min-h-36 min-w-0 flex-col items-start justify-between gap-4 overflow-hidden rounded-panel bg-linear-to-br from-action to-tertiary p-4 text-left text-content-inverse shadow-panel transition-shadow hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary tablet:p-5"
        onClick={(event) => {
          event.currentTarget.focus()
          setOpen(true)
          trackJobXRayEvent("job_xray_card_preview_opened")
        }}>
        <span aria-hidden="true" className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full border border-white/20 ring-32 ring-white/5" />
        <span aria-hidden="true" className="relative flex h-15 w-20 items-center justify-center">
          <span className="absolute h-11 w-15 translate-x-2 -translate-y-1 rotate-12 rounded-xl border border-white/35 bg-white/10" />
          <span className="relative grid h-12 w-16 -translate-x-1 -rotate-6 place-items-center rounded-xl border border-white/45 bg-white/15 shadow-md transition-transform group-hover:rotate-0">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <circle cx="9" cy="9" r="1" />
              <path d="m4 17 5-4 3 2 4-5 5 4" />
            </svg>
          </span>
        </span>
        <span className="relative flex w-full items-center justify-between gap-3">
          <span className="wrap-anywhere font-display text-base font-semibold tracking-tight">{copy.open}</span>
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
            <path d="M5 12h14m-5-5 5 5-5 5" />
          </svg>
        </span>
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} titleId={titleId} descriptionId={descriptionId} className="min-[640px]:max-w-[544px]">
        <div lang={lang === "ua" ? "uk" : lang} className="p-4 min-[640px]:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 id={titleId} className="font-display text-xl font-semibold">{copy.title}</h2>
            <IconButton label={translations[lang].close} onClick={() => setOpen(false)}>
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </IconButton>
          </div>
          <p id={descriptionId} className="text-sm leading-relaxed text-content-secondary">{copy.privacy}</p>
          {open && <JobShareCardPreview key={lang} card={card} lang={lang} />}
        </div>
      </Dialog>
    </>
  )
}

function JobShareCardPreview({ card, lang }: { card: JobShareCardData; lang: Lang }) {
  const [preview, setPreview] = useState<Preview>({ status: "loading" })
  const [attempt, setAttempt] = useState(0)
  const copy = jobShareCardCopy[lang]
  const alt = [
    `ApproxMate Job X-Ray. ${card.heading} ${card.score} / 100. ${card.rating}.`,
    card.description,
    ...card.rows.map(({ label, text }) => `${label} — ${text}.`),
    card.url,
  ].join(" ")

  useEffect(() => {
    let active = true
    let objectUrl: string | undefined
    renderJobShareCard(card).then((blob) => {
      if (!active) return
      objectUrl = URL.createObjectURL(blob)
      setPreview({ status: "ready", url: objectUrl })
    }).catch(() => {
      if (active) setPreview({ status: "error" })
    })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [card, attempt])

  return (
    <>
      <div className="mx-auto mt-4 grid aspect-square w-full max-w-[420px] place-items-center overflow-hidden rounded-card bg-surface-subtle">
        {preview.status === "ready" && <img src={preview.url} alt={alt} className="block w-full" />}
        {preview.status === "loading" && <p role="status" className="p-4 text-center text-sm text-content-secondary">{copy.loading}</p>}
        {preview.status === "error" && (
          <div className="grid justify-items-center gap-2 p-4 text-center">
            <p role="alert" className="text-sm text-danger">{copy.error}</p>
            <Button variant="secondary" onClick={() => {
              setPreview({ status: "loading" })
              setAttempt(attempt + 1)
            }}>{copy.retry}</Button>
          </div>
        )}
      </div>
      {preview.status === "ready" && (
        <div className="mt-4 flex justify-end">
          <a
            href={preview.url}
            download="approxmate-job-xray.png"
            onClick={() => trackJobXRayEvent("job_xray_card_download_requested")}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-control bg-primary px-4 text-[13px] font-semibold text-content-inverse transition-colors hover:bg-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary min-[640px]:w-auto"
          >
            {copy.download}
          </a>
        </div>
      )}
    </>
  )
}
