import { useId, useRef, useState } from "react"
import { comparisonImportCopy } from "../../i18n/comparisonImport"
import { savedComparisonsCopy } from "../../i18n/savedComparisons"
import { htmlLanguage } from "../../i18n/site"
import {
  importSavedComparisons, readComparisonImport, type ComparisonImportError, type SavedComparison,
} from "../../lib/savedComparisons"
import type { Lang } from "../../types"
import { Button } from "../ui/Button"
import { Dialog } from "../ui/Dialog"

export function ComparisonImportDialog({ lang, existing, onClose, onImport }: {
  lang: Lang
  existing: readonly SavedComparison[] | null
  onClose: () => void
  onImport: (result: { added: number; failed: boolean }) => void
}) {
  const titleId = useId()
  const descriptionId = useId()
  const input = useRef<HTMLInputElement>(null)
  const selection = useRef(0)
  const [filename, setFilename] = useState<string>()
  const writing = useRef(false)
  const [preview, setPreview] = useState<SavedComparison[]>()
  const [error, setError] = useState<ComparisonImportError | "writeFailed">()
  const [reading, setReading] = useState(false)
  const [busy, setBusy] = useState(false)
  const copy = comparisonImportCopy[lang]

  const seen = new Set(existing?.map(({ id }) => id))
  const candidates = preview?.filter(({ id }) => {
    if (seen.has(id)) return false
    seen.add(id)
    return true
  }) ?? []

  async function selectFile(file: File | undefined) {
    const current = ++selection.current
    setFilename(file?.name)
    setPreview(undefined)
    setError(undefined)
    setReading(Boolean(file))
    if (!file) return
    const result = await readComparisonImport(file)
    if (current !== selection.current) return
    setReading(false)
    if ("error" in result) setError(result.error)
    else setPreview(result.entries)
  }

  async function confirmImport() {
    if (writing.current || !existing || !candidates.length) return
    writing.current = true
    setBusy(true)
    setError(undefined)
    const result = await importSavedComparisons(candidates)
    writing.current = false
    setBusy(false)
    if (result.failed) setError("writeFailed")
    onImport(result)
  }

  return (
    <Dialog open titleId={titleId} descriptionId={descriptionId}
      className="max-[639px]:h-auto max-[639px]:max-h-[calc(100dvh-2rem)] max-[639px]:w-[calc(100%-2rem)] max-[639px]:rounded-panel min-[640px]:max-w-[480px]!"
      onClose={() => { if (!writing.current) onClose() }}>
      <div lang={htmlLanguage[lang]} className="grid gap-4 p-4 tablet:p-6">
        <h2 id={titleId} className="font-display text-xl font-semibold">{copy.title}</h2>
        <p id={descriptionId} className="text-sm text-text-secondary">{copy.description}</p>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Button size="lg" variant="secondary" disabled={busy} onClick={() => input.current?.click()}>{copy.choose}</Button>
          {filename && <p dir="auto" title={filename} className="min-w-0 flex-1 truncate text-sm text-text-secondary">{filename}</p>}
          <input ref={input} type="file" accept=".json,application/json" aria-label={copy.file} hidden disabled={busy}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0]
              event.currentTarget.value = ""
              void selectFile(file)
            }} />
        </div>
        <div role="status" className={reading || preview ? "grid gap-2 text-sm" : "sr-only"}>
          {reading && <p>{copy.reading}</p>}
          {preview && (
            <>
              <dl className="grid grid-cols-2 gap-3 rounded-card bg-surface-subtle p-3">
                <div><dt className="text-text-secondary">{copy.ready}</dt><dd className="text-lg font-semibold tabular-nums">{candidates.length}</dd></div>
                <div><dt className="text-text-secondary">{copy.skipped}</dt><dd className="text-lg font-semibold tabular-nums">{preview.length - candidates.length}</dd></div>
              </dl>
              {!candidates.length && <p className="text-text-secondary">{copy.noNew}</p>}
            </>
          )}
        </div>
        {(error || existing === null) && <p role="alert" className="text-sm text-danger">{error ? copy[error] : savedComparisonsCopy[lang].unavailable}</p>}
        <div className="flex flex-col gap-2 min-[480px]:flex-row min-[480px]:justify-end">
          <Button size="lg" variant="secondary" disabled={busy} onClick={onClose}>{savedComparisonsCopy[lang].cancel}</Button>
          <Button size="lg" disabled={busy || !existing || !candidates.length} onClick={() => void confirmImport()}>{copy.confirm}</Button>
        </div>
      </div>
    </Dialog>
  )
}
