import { useEffect, useId, useRef, useState } from "react"
import { comparisonImportCopy } from "../../i18n/comparisonImport"
import { savedComparisonsCopy } from "../../i18n/savedComparisons"
import { htmlLanguage } from "../../i18n/site"
import { translations, type Translation } from "../../i18n/translations"
import { trackComparisonEvent } from "../../lib/analytics"
import type { CompareDrafts, OfferDraft } from "../../lib/compareDrafts"
import {
  deleteComparison, downloadSavedComparisons, isComparisonStorageEvent, loadSavedComparisons, saveComparison, type SavedComparison,
} from "../../lib/savedComparisons"
import type { Lang } from "../../types"
import { Button } from "../ui/Button"
import { Dialog } from "../ui/Dialog"
import { ComparisonImportDialog } from "./ComparisonImportDialog"

function offerLabel(offer: OfferDraft, t: Translation) {
  const amount = Number(offer.amount).toLocaleString(t.locale, { maximumFractionDigits: 2 })
  return `${amount} ${offer.currency}/${t.salaryPeriod[offer.period]}`
}

export function SavedComparisons({ lang, offers, canSave, onOpen }: {
  lang: Lang
  offers: CompareDrafts
  canSave: boolean
  onOpen: (offers: CompareDrafts) => void
}) {
  const [entries, setEntries] = useState(loadSavedComparisons)
  const [removal, setRemoval] = useState<{ id: string; name: string }>()
  const [deleteFailed, setDeleteFailed] = useState(false)
  const [status, setStatus] = useState<"saved" | "opened" | "removed" | "saveFailed" | "exportStarted" | "exportFailed" | { imported: number }>()
  const [importOpen, setImportOpen] = useState(false)
  const exportHintId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const titleId = "saved-comparisons"
  const dialogTitleId = useId()
  const descriptionId = useId()
  const copy = savedComparisonsCopy[lang]
  const importCopy = comparisonImportCopy[lang]
  const t = translations[lang]
  const dates = new Intl.DateTimeFormat(t.locale, { dateStyle: "medium", timeStyle: "short" })

  useEffect(() => {
    function refresh(event: StorageEvent) {
      if (isComparisonStorageEvent(event)) setEntries(loadSavedComparisons())
    }
    window.addEventListener("storage", refresh)
    return () => window.removeEventListener("storage", refresh)
  }, [])

  function save() {
    if (!saveComparison(offers)) {
      setStatus("saveFailed")
      return
    }
    setEntries(loadSavedComparisons())
    setStatus("saved")
    trackComparisonEvent("comparison_saved")
  }

  function exportComparisons() {
    // Read the latest list in case another tab just added or removed an entry.
    const current = loadSavedComparisons()
    if (!current?.length) {
      setEntries(current)
      setStatus("exportFailed")
      return
    }
    try {
      downloadSavedComparisons(current)
      setStatus("exportStarted")
    } catch {
      setStatus("exportFailed")
    }
  }

  function remove(id: SavedComparison["id"]) {
    if (!deleteComparison(id)) {
      setDeleteFailed(true)
      return
    }
    setEntries(loadSavedComparisons())
    setRemoval(undefined)
    setStatus("removed")
    // The delete trigger disappears with its row.
    requestAnimationFrame(() => heading.current?.focus())
  }

  return (
    <section aria-labelledby={titleId} className="min-w-0 rounded-panel border border-border-subtle bg-surface p-4 shadow-panel tablet:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 ref={heading} id={titleId} tabIndex={-1} className="font-display text-lg font-semibold tracking-tight text-text-primary">{copy.title}</h2>
        <Button size="lg" disabled={!canSave || entries === null} onClick={save}>{copy.saveComparison}</Button>
      </div>
      <p className="mt-2 text-sm text-text-secondary">{entries === null ? copy.unavailable : copy.local}</p>
      {entries !== null && !canSave && <p className="mt-1 text-sm text-text-secondary">{copy.incomplete}</p>}
      {entries?.length === 0 && <p className="mt-3 rounded-card bg-surface-subtle px-3 py-3 text-sm text-text-secondary">{copy.empty}</p>}
      {!!entries?.length && (
        <ul className="mt-3 divide-y divide-border-subtle border-y border-border-subtle">
          {entries.map((entry) => {
            const date = dates.format(entry.savedAt)
            const name = entry.name ?? `${offerLabel(entry.offers.A, t)} vs ${offerLabel(entry.offers.B, t)}`
            return (
              <li key={entry.id} className="flex flex-col gap-1.5 py-2.5 tablet:flex-row tablet:items-center tablet:justify-between tablet:gap-4">
                <div className="min-w-0">
                  <p dir="auto" className="wrap-anywhere text-sm font-semibold text-text-primary">{name}</p>
                  <time className="text-xs text-text-secondary" dateTime={new Date(entry.savedAt).toISOString()}>{date}</time>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button size="lg" variant="secondary" aria-label={copy.actionFor(copy.open, name, date)} onClick={() => {
                    onOpen(entry.offers)
                    setStatus("opened")
                  }}>{copy.open}</Button>
                  <Button size="lg" variant="ghost" aria-haspopup="dialog" aria-label={copy.actionFor(copy.remove, name, date)} onClick={(event) => {
                    event.currentTarget.focus()
                    setDeleteFailed(false)
                    setStatus(undefined)
                    setRemoval({ id: entry.id, name })
                  }}>{copy.remove}</Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {entries !== null && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {!!entries.length && <p id={exportHintId} className="text-sm text-text-secondary">{copy.exportHint}</p>}
          <div className="ms-auto flex flex-wrap gap-2">
            <Button size="lg" variant="secondary" aria-haspopup="dialog" onClick={(event) => {
              event.currentTarget.focus()
              setStatus(undefined)
              setImportOpen(true)
            }}>{importCopy.title}</Button>
            {!!entries.length && <Button size="lg" variant="secondary" aria-describedby={exportHintId} onClick={exportComparisons}>{copy.exportJson}</Button>}
          </div>
        </div>
      )}
      <p role="status" className={status !== undefined ? `mt-3 text-sm ${status === "saveFailed" || status === "exportFailed" ? "text-danger" : "text-text-secondary"}` : "sr-only"}>
        {typeof status === "object" ? importCopy.imported(status.imported) : status && copy[status]}
      </p>
      {importOpen && (
        <ComparisonImportDialog lang={lang} existing={entries} onClose={() => setImportOpen(false)} onImport={({ added, failed }) => {
          setEntries(loadSavedComparisons())
          if (!failed) {
            setImportOpen(false)
            setStatus({ imported: added })
          }
        }} />
      )}
      {removal && (
        <Dialog open titleId={dialogTitleId} descriptionId={descriptionId}
          className="max-[639px]:h-auto max-[639px]:max-h-[calc(100dvh-2rem)] max-[639px]:w-[calc(100%-2rem)] max-[639px]:rounded-panel min-[640px]:max-w-[480px]!"
          onClose={() => setRemoval(undefined)}>
          <div lang={htmlLanguage[lang]} className="grid gap-4 p-4 tablet:p-6">
            <h2 id={dialogTitleId} className="font-display text-xl font-semibold">{copy.confirmRemoval}</h2>
            <p id={descriptionId} className="wrap-anywhere text-sm text-text-secondary">{copy.removalMessage(removal.name)}</p>
            {deleteFailed && <p role="alert" className="text-sm text-danger">{copy.deleteFailed}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button size="lg" variant="secondary" onClick={() => setRemoval(undefined)}>{copy.cancel}</Button>
              <Button size="lg" variant="secondary" className="text-danger!" onClick={() => remove(removal.id)}>{copy.remove}</Button>
            </div>
          </div>
        </Dialog>
      )}
    </section>
  )
}
