import { useEffect, useId, useRef, useState } from "react"
import { savedComparisonsCopy } from "../../i18n/savedComparisons"
import { htmlLanguage } from "../../i18n/site"
import { translations } from "../../i18n/translations"
import type { CompareDrafts } from "../../lib/compareDrafts"
import {
  deleteComparison, isComparisonStorageEvent, loadSavedComparisons,
  maxComparisonNameLength, saveComparison, type SavedComparison,
} from "../../lib/savedComparisons"
import type { Lang } from "../../types"
import { Button } from "../ui/Button"
import { Dialog } from "../ui/Dialog"

type Editor = { type: "save" } | { type: "delete"; entry: SavedComparison }

export function SavedComparisons({ lang, offers, canSave, onOpen }: {
  lang: Lang
  offers: CompareDrafts
  canSave: boolean
  onOpen: (offers: CompareDrafts) => void
}) {
  const [entries, setEntries] = useState(loadSavedComparisons)
  const [editor, setEditor] = useState<Editor>()
  const [name, setName] = useState("")
  const [error, setError] = useState<"nameRequired" | "saveFailed" | "deleteFailed">()
  const [status, setStatus] = useState<"saved" | "opened" | "removed">()
  const heading = useRef<HTMLHeadingElement>(null)
  const titleId = "saved-comparisons"
  const dialogTitleId = useId()
  const descriptionId = useId()
  const errorId = useId()
  const copy = savedComparisonsCopy[lang]
  const dates = new Intl.DateTimeFormat(translations[lang].locale, { dateStyle: "medium", timeStyle: "short" })

  useEffect(() => {
    function refresh(event: StorageEvent) {
      if (isComparisonStorageEvent(event)) setEntries(loadSavedComparisons())
    }
    window.addEventListener("storage", refresh)
    return () => window.removeEventListener("storage", refresh)
  }, [])

  function start(next: Editor) {
    setName("")
    setError(undefined)
    setStatus(undefined)
    setEditor(next)
  }

  function submit() {
    if (editor?.type === "save") {
      const trimmedName = name.trim()
      if (!trimmedName) {
        setError("nameRequired")
        return
      }
      if (!canSave || !saveComparison(trimmedName, offers)) {
        setError("saveFailed")
        return
      }
      setStatus("saved")
    } else if (editor?.type === "delete") {
      if (!deleteComparison(editor.entry.id)) {
        setError("deleteFailed")
        return
      }
      setStatus("removed")
      // The delete trigger disappears with its row.
      requestAnimationFrame(() => heading.current?.focus())
    } else {
      return
    }
    setEntries(loadSavedComparisons())
    setEditor(undefined)
  }

  return (
    <section aria-labelledby={titleId} className="min-w-0 rounded-panel border border-border-subtle bg-surface p-4 shadow-panel tablet:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 ref={heading} id={titleId} tabIndex={-1} className="font-display text-lg font-semibold tracking-tight text-text-primary">{copy.title}</h2>
        <Button size="lg" aria-haspopup="dialog" disabled={!canSave || entries === null} onClick={(event) => {
          event.currentTarget.focus()
          start({ type: "save" })
        }}>{copy.saveComparison}</Button>
      </div>
      <p className="mt-2 text-sm text-text-secondary">{entries === null ? copy.unavailable : copy.local}</p>
      {entries !== null && !canSave && <p className="mt-1 text-sm text-text-secondary">{copy.incomplete}</p>}
      {entries?.length === 0 && <p className="mt-3 rounded-card bg-surface-subtle px-3 py-3 text-sm text-text-secondary">{copy.empty}</p>}
      {!!entries?.length && (
        <ul className="mt-3 divide-y divide-border-subtle border-y border-border-subtle">
          {entries.map((entry) => {
            const date = dates.format(entry.savedAt)
            return (
              <li key={entry.id} className="flex flex-col gap-1.5 py-2.5 tablet:flex-row tablet:items-center tablet:justify-between tablet:gap-4">
                <div className="min-w-0">
                  <p dir="auto" className="wrap-anywhere text-sm font-semibold text-text-primary">{entry.name}</p>
                  <time className="text-xs text-text-secondary" dateTime={new Date(entry.savedAt).toISOString()}>{date}</time>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button size="lg" variant="secondary" aria-label={copy.actionFor(copy.open, entry.name, date)} onClick={() => {
                    onOpen(entry.offers)
                    setStatus("opened")
                  }}>{copy.open}</Button>
                  <Button size="lg" variant="ghost" aria-haspopup="dialog" aria-label={copy.actionFor(copy.remove, entry.name, date)} onClick={(event) => {
                    event.currentTarget.focus()
                    start({ type: "delete", entry })
                  }}>{copy.remove}</Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <p role="status" className={status ? "mt-3 text-sm text-text-secondary" : "sr-only"}>{status && copy[status]}</p>
      {editor && (
        <Dialog open titleId={dialogTitleId} descriptionId={editor.type === "delete" ? descriptionId : undefined}
          className="max-[639px]:h-auto max-[639px]:max-h-[calc(100dvh-2rem)] max-[639px]:w-[calc(100%-2rem)] max-[639px]:rounded-panel min-[640px]:max-w-[480px]!"
          onClose={() => setEditor(undefined)}>
          <form lang={htmlLanguage[lang]} className="grid gap-4 p-4 tablet:p-6" noValidate onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}>
            <h2 id={dialogTitleId} className="font-display text-xl font-semibold">
              {editor.type === "save" ? copy.saveComparison : copy.confirmRemoval}
            </h2>
            {editor.type === "save" ? (
              <label className="grid gap-1.5 text-sm font-medium">
                {copy.name}
                <input required type="text" dir="auto" maxLength={maxComparisonNameLength} value={name}
                  aria-invalid={error === "nameRequired" || undefined} aria-describedby={error ? errorId : undefined}
                  className="min-h-12 w-full min-w-0 rounded-control border border-border-strong px-3 text-base font-normal focus-visible:outline-2 focus-visible:outline-primary"
                  onChange={(event) => {
                    setName(event.target.value)
                    setError(undefined)
                  }} />
              </label>
            ) : (
              <p id={descriptionId} className="wrap-anywhere text-sm text-text-secondary">{copy.removalMessage(editor.entry.name)}</p>
            )}
            {error && <p id={errorId} role="alert" className="text-sm text-danger">{copy[error]}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button size="lg" variant="secondary" onClick={() => setEditor(undefined)}>{copy.cancel}</Button>
              <Button size="lg" type="submit" variant={editor.type === "delete" ? "secondary" : "primary"}
                className={editor.type === "delete" ? "text-danger!" : undefined}>
                {editor.type === "delete" ? copy.remove : copy.save}
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </section>
  )
}
