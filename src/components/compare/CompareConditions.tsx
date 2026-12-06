import { useId, useState } from "react"
import { compareTranslations } from "../../i18n/compare"
import { conditionsCopy } from "../../i18n/offerConditions"
import type { OfferDraft } from "../../lib/compareDrafts"
import type { CompareSlot } from "../../lib/jobOfferHandoff"
import { conditionFields, maxConditionLength, type OfferConditions } from "../../lib/offerConditions"
import type { Lang } from "../../types"
import { Button } from "../ui/Button"
import { Dialog } from "../ui/Dialog"

const slots = ["A", "B"] as const
const cell = "px-2 py-3 text-left align-top wrap-anywhere tablet:px-4"

export function CompareConditions({ offers, lang, onSave, onPreference }: {
  offers: Record<CompareSlot, OfferDraft> & { preferred?: CompareSlot }
  lang: Lang
  onSave: (slot: CompareSlot, conditions: OfferConditions) => void
  onPreference: (slot: CompareSlot | undefined) => void
}) {
  const [editor, setEditor] = useState<{ slot: CompareSlot; draft: OfferConditions }>()
  const titleId = useId()
  const editTitleId = useId()
  const copy = conditionsCopy[lang]
  const c = compareTranslations[lang]
  const names = { A: c.offerA, B: c.offerB }
  const close = () => setEditor(undefined)

  return (
    <section aria-labelledby={titleId} className="min-w-0 rounded-panel border border-border-subtle bg-surface p-3 shadow-panel tablet:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 px-1">
        <h2 id={titleId} className="font-display text-lg font-semibold tracking-tight text-text-primary">{copy.title}</h2>
        <div className="flex flex-wrap gap-2">
          {slots.map((slot) => (
            <Button key={slot} variant="secondary" aria-haspopup="dialog" onClick={(event) => {
              event.currentTarget.focus()
              setEditor({ slot, draft: offers[slot].conditions })
            }}>{copy.edit(names[slot])}</Button>
          ))}
        </div>
      </div>
      <div className="overflow-hidden rounded-card border border-border-subtle">
        <table role="table" aria-labelledby={titleId} className="block w-full table-fixed border-collapse text-sm tablet:table">
          <colgroup className="hidden tablet:table-column-group"><col className="w-[28%]" /><col /><col /></colgroup>
          <thead role="rowgroup" className="block tablet:table-header-group">
            <tr role="row" className="grid grid-cols-2 bg-surface-subtle tablet:table-row">
              <td role="cell" className="sr-only tablet:not-sr-only" />
              {slots.map((slot) => (
                <th key={slot} role="columnheader" scope="col" className={`${cell} ${offers[slot].contract === "B2B" ? "bg-contract-b2b" : "bg-contract-uop"} font-semibold`}>
                  {names[slot]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup" className="block tablet:table-row-group">
            {conditionFields.map((field) => (
              <tr key={field} role="row" className="grid grid-cols-2 border-t border-border-subtle tablet:table-row">
                <th role="rowheader" scope="row" className={`${cell} col-span-2 bg-surface-subtle font-medium max-tablet:py-1.5`}>{copy.fields[field]}</th>
                {slots.map((slot) => {
                  const value = offers[slot].conditions[field].trim()
                  return <td key={slot} role="cell" className={`${cell} whitespace-pre-line ${value ? "" : "text-text-secondary"}`} dir={value ? "auto" : undefined}>{value || copy.unknown}</td>
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <label className="mt-4 flex flex-wrap items-center gap-2 px-1 text-sm font-medium">
        {copy.preference}
        <select className="min-h-11 max-w-full rounded-control border border-border-strong bg-surface px-3 focus-visible:outline-2 focus-visible:outline-primary" value={offers.preferred ?? ""} onChange={(event) => {
          const { value } = event.target
          onPreference(value === "A" || value === "B" ? value : undefined)
        }}>
          <option value="">{copy.undecided}</option>
          {slots.map((slot) => <option key={slot} value={slot}>{names[slot]}</option>)}
        </select>
      </label>
      {editor && (
        <Dialog open titleId={editTitleId} onClose={close}>
          <form lang={lang === "ua" ? "uk" : lang} className="grid gap-4 p-4 tablet:p-6" onSubmit={(event) => {
            event.preventDefault()
            onSave(editor.slot, editor.draft)
            close()
          }}>
            <h2 id={editTitleId} className="font-display text-xl font-semibold">{copy.edit(names[editor.slot])}</h2>
            <div className="grid gap-4 min-[640px]:grid-cols-2">
              {conditionFields.map((field) => (
                <label key={field} className="grid min-w-0 gap-1.5 text-sm font-medium">
                  {copy.fields[field]}
                  <textarea className="w-full min-w-0 resize-y rounded-control border border-border-strong px-3 py-2 text-base font-normal leading-6 focus-visible:outline-2 focus-visible:outline-primary tablet:text-sm"
                    dir="auto" rows={3} maxLength={maxConditionLength} placeholder={copy.unknown} value={editor.draft[field]}
                    onChange={(event) => {
                      const value = event.target.value
                      setEditor((current) => current && { ...current, draft: { ...current.draft, [field]: value } })
                    }} />
                </label>
              ))}
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary" onClick={close}>{copy.cancel}</Button>
              <Button type="submit">{copy.save}</Button>
            </div>
          </form>
        </Dialog>
      )}
    </section>
  )
}
