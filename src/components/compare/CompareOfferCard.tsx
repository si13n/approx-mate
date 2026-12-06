import type { CompareTranslation } from "../../i18n/compare"
import type { Translation } from "../../i18n/translations"
import type { OfferDraft } from "../../lib/compareDrafts"
import { annualWorkingDays, type estimateComparisonOffer } from "../../lib/compareOffers"
import { fmt } from "../../lib/formatting"

interface CompareOfferCardProps {
  title: string
  offer: OfferDraft
  estimate: ReturnType<typeof estimateComparisonOffer>
  onChange: (offer: OfferDraft) => void
  t: Translation
  c: CompareTranslation
}

const field = "min-h-11 w-full min-w-0 rounded-control border border-border-subtle bg-white px-3 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-primary"
const label = "flex min-w-0 flex-col gap-1.5 text-sm font-medium text-text-primary"
const note = "text-xs font-normal leading-4 text-text-secondary"
const paidDayOptions = Array.from({ length: 31 }, (_, index) => index + 1)

function validOfferDays(raw: string, maximum: number) {
  const value = Number(raw)
  return Number.isInteger(value) && value >= 0 && value <= maximum
}

export function CompareOfferCard({ title, offer, estimate, onChange, t, c }: CompareOfferCardProps) {
  const isB2B = offer.contract === "B2B"
  const workingDays = annualWorkingDays(offer)
  const amountInvalid = offer.amount !== "" && !(Number(offer.amount) > 0 && Number.isFinite(Number(offer.amount)))
  const unbilledInvalid = isB2B && !validOfferDays(offer.unbilledDays, workingDays)
  const leaveInvalid = !validOfferDays(offer.paidLeave, workingDays)
  const update = (change: Partial<OfferDraft>) => onChange({ ...offer, ...change })

  return (
    <fieldset className="min-w-0 rounded-panel border border-border-subtle bg-surface p-4 shadow-panel tablet:p-6">
      <legend className={`rounded-full px-3 py-1 font-display text-sm font-semibold text-text-primary ${isB2B ? "bg-contract-b2b" : "bg-contract-uop"}`}>{title}</legend>
      <div className="grid gap-3">
        <label className={label}>
          {c.contract}
          <select className={field} value={offer.contract} onChange={(event) => update({ contract: event.target.value as OfferDraft["contract"] })}>
            <option value="B2B">B2B</option>
            <option value="UoP">UoP</option>
          </select>
        </label>
        <label className={label}>
          {isB2B ? c.invoice : c.gross}
          <input className={field} type="number" inputMode="decimal" min="0.01" step="0.01" value={offer.amount}
            onChange={(event) => update({ amount: event.target.value })} aria-invalid={amountInvalid} />
          {amountInvalid && <span className="text-xs text-danger">{c.amountError}</span>}
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className={label}>
            {t.currency}
            <select className={field} value={offer.currency} onChange={(event) => update({ currency: event.target.value as OfferDraft["currency"] })}>
              <option value="PLN">PLN</option>
              <option value="EUR">EUR</option>
              <option value="USD">USD</option>
            </select>
          </label>
          <label className={label}>
            {t.salaryPeriodLabel}
            <select className={field} value={offer.period} onChange={(event) => update({ period: event.target.value as OfferDraft["period"] })}>
              <option value="month">{t.salaryPeriod.month}</option>
              <option value="year">{t.salaryPeriod.year}</option>
              <option value="day">{t.salaryPeriod.day}</option>
              <option value="hour">{t.salaryPeriod.hour}</option>
            </select>
          </label>
        </div>
        {offer.period === "day" && (
          <label className={label}>
            {t.paidDaysPerMonth}
            <select className={field} value={offer.paidDaysPerMonth} onChange={(event) => update({ paidDaysPerMonth: Number(event.target.value) })}>
              {paidDayOptions.map((days) => <option key={days}>{days}</option>)}
            </select>
          </label>
        )}
        <label className={label}>
          {c.paidLeave}
          <input className={field} type="number" inputMode="numeric" min={0} max={workingDays} step={1} placeholder={c.optional}
            value={offer.paidLeave} onChange={(event) => update({ paidLeave: event.target.value })} aria-invalid={leaveInvalid} />
          <span className={note}>{c.leaveHint}</span>
          {leaveInvalid && <span className="text-xs text-danger">{c.daysError(workingDays)}</span>}
        </label>
        {isB2B && (
          <label className={label}>
            {c.unbilledDays}
            <input className={field} type="number" inputMode="numeric" min={0} max={workingDays} step={1}
              value={offer.unbilledDays} onChange={(event) => update({ unbilledDays: event.target.value })} aria-invalid={unbilledInvalid} />
            <span className={note}>{c.unbilledHint(workingDays)}</span>
            {unbilledInvalid && <span className="text-xs text-danger">{c.daysError(workingDays)}</span>}
          </label>
        )}
      </div>
      {estimate ? (
        <div className="mt-5 border-t border-border-subtle pt-4">
          <dl className="space-y-2 text-sm text-text-secondary">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <dt>{t.monthlyAverage}</dt><dd className="tabular-nums">{fmt(estimate.monthlyAverage, "PLN", 2, t.locale)}</dd>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <dt>{c.annualGross}</dt><dd className="tabular-nums">{fmt(estimate.annualGross, "PLN", 2, t.locale)}</dd>
            </div>
            {isB2B && (
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <dt>{c.unbilledRevenue}</dt><dd className="tabular-nums">{fmt(estimate.unbilledRevenue, "PLN", 2, t.locale)}</dd>
              </div>
            )}
          </dl>
        </div>
      ) : (
        <p className="mt-5 text-sm text-text-secondary">{unbilledInvalid ? c.daysError(workingDays) : c.enterOffer}</p>
      )}
    </fieldset>
  )
}
