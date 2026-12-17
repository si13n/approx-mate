import { useId, useState, type FormEvent } from "react"
import { jobXRayCopy } from "../../i18n/jobXRay"
import { compareTranslations } from "../../i18n/compare"
import { recruiterReplyCopy } from "../../i18n/recruiterReply"
import { translations } from "../../i18n/translations"
import {
  jobOfferContracts,
  jobOfferCurrencies,
  jobOfferPeriods,
  openConfirmedJobOffer,
  readConfirmedJobOffer,
  type CompareSlot,
  type ConfirmedJobOffer,
} from "../../lib/jobOfferHandoff"
import { quotedSalaryAmounts } from "../../lib/jobSalaryAmounts"
import { DEFAULT_PAID_DAYS_PER_MONTH, HOURS_PER_MONTH } from "../../lib/salaryPeriod"
import type { Lang } from "../../types"
import { Dialog } from "../ui/Dialog"
import { Button } from "../ui/Button"

const field = "min-h-11 w-full min-w-0 rounded-control border border-border-subtle bg-surface px-3 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-primary"
const label = "grid min-w-0 gap-1.5 text-sm font-medium"

export function JobOfferConfirmation({ evidence, lang, replyOffer, onConfirm }: {
  evidence: string[]
  lang: Lang
  replyOffer?: ConfirmedJobOffer
  onConfirm: (offer: ConfirmedJobOffer | undefined) => void
}) {
  const [open, setOpen] = useState(false)
  const titleId = useId()
  const [amount, setAmount] = useState("")
  const [currency, setCurrency] = useState("")
  const [period, setPeriod] = useState("")
  const [contract, setContract] = useState("")
  const [amountKind, setAmountKind] = useState("")
  const [days, setDays] = useState(DEFAULT_PAID_DAYS_PER_MONTH)
  const [handoffFailed, setHandoffFailed] = useState(false)
  const t = translations[lang]
  const copy = jobXRayCopy[lang].offer
  const replyCopy = recruiterReplyCopy[lang]
  const compare = compareTranslations[lang]
  const amounts = quotedSalaryAmounts(evidence)
  const upfrontKind = contract === "B2B" ? "invoice" : "gross"
  const offer = readConfirmedJobOffer({
    amount: Number(amount),
    currency,
    period,
    contract,
    amountKind,
    lang,
    paidDaysPerMonth: period === "day" ? days : DEFAULT_PAID_DAYS_PER_MONTH,
  })
  const canCompare = offer && offer.amountKind !== "net"

  function useOffer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const button = (event.nativeEvent as SubmitEvent).submitter
    const destination = button instanceof HTMLButtonElement && (button.value === "A" || button.value === "B")
      ? button.value
      : "calculator"
    if (offer) setHandoffFailed(!openConfirmedJobOffer(offer, destination))
  }

  return (
    <>
      <Button variant="ghost" className="-ml-3 mt-1" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {copy.heading}
      </Button>
      {replyOffer && <p className="text-xs text-text-secondary" role="status">{replyCopy.offerReady}</p>}
      <Dialog open={open} onClose={() => setOpen(false)} titleId={titleId}>
        <form onSubmit={useOffer} onChange={() => onConfirm(undefined)} className="grid gap-4 p-4 min-[640px]:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 id={titleId} className="font-display text-xl font-semibold">{copy.heading}</h2>
            <Button variant="ghost" onClick={() => setOpen(false)}>{t.close}</Button>
          </div>
          <p className="text-sm text-text-secondary">{copy.instructions}</p>
          {amounts.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-text-secondary">{copy.quotedAmounts}</span>
              {amounts.map((value) => (
                <Button key={value} variant="secondary" size="sm" aria-pressed={amount !== "" && Number(amount) === value} onClick={() => {
                  setAmount(String(value))
                  onConfirm(undefined)
                }}>
                  {value.toLocaleString(t.locale, { maximumFractionDigits: 2 })}
                </Button>
              ))}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3 min-[640px]:grid-cols-3">
            <label className={label}>
              {copy.amount}
              <input className={field} type="number" inputMode="decimal" min="0.01" step="0.01" value={amount} required onChange={(event) => setAmount(event.target.value)} />
            </label>
            <label className={label}>
              {t.currency}
              <select className={field} value={currency} required onChange={(event) => setCurrency(event.target.value)}>
                <option value="">{copy.select}</option>
                {jobOfferCurrencies.map((option) => <option key={option}>{option}</option>)}
              </select>
            </label>
            <label className={label}>
              {t.salaryPeriodLabel}
              <select className={field} value={period} required onChange={(event) => setPeriod(event.target.value)}>
                <option value="">{copy.select}</option>
                {jobOfferPeriods.map((option) => <option key={option} value={option}>{t.salaryPeriod[option]}</option>)}
              </select>
            </label>
            <label className={label}>
              {compare.contract}
              <select className={field} value={contract} required onChange={(event) => {
                setContract(event.target.value)
                if (amountKind !== "net") setAmountKind("")
              }}>
                <option value="">{copy.select}</option>
                {jobOfferContracts.map((option) => <option key={option}>{option}</option>)}
              </select>
            </label>
            <label className={label}>
              {copy.amountKind}
              <select className={field} value={amountKind} required disabled={!contract} onChange={(event) => setAmountKind(event.target.value)}>
                <option value="">{copy.select}</option>
                <option value={upfrontKind}>{copy[upfrontKind]}</option>
                <option value="net">{copy.net}</option>
              </select>
            </label>
            {period === "day" && (
              <label className={label}>
                {t.paidDaysPerMonth}
                <input className={field} type="number" min="1" max="31" step="1" value={days || ""} required onChange={(event) => setDays(Number(event.target.value))} />
              </label>
            )}
          </div>
          {period === "hour" && <p className="text-xs text-text-secondary">{copy.hourlyBasis(HOURS_PER_MONTH)}</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={!offer}>{copy.calculator}</Button>
            {(["A", "B"] as const satisfies readonly CompareSlot[]).map((slot) => (
              <Button key={slot} type="submit" value={slot} variant="secondary" disabled={!canCompare}>
                {copy.compare(slot)}
              </Button>
            ))}
            <Button variant="secondary" disabled={!offer} onClick={(event) => {
              if (offer && event.currentTarget.form?.reportValidity()) {
                onConfirm(offer)
                setOpen(false)
              }
            }}>{replyCopy.useOffer}</Button>
          </div>
          <p className="text-xs text-text-secondary">{amountKind === "net" ? copy.netOnly : copy.compareNote}</p>
          {handoffFailed && <p className="text-sm text-danger" role="alert">{copy.handoffFailed}</p>}
        </form>
      </Dialog>
    </>
  )
}
