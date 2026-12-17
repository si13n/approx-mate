import { useState } from "react"
import { jobXRayCopy } from "../../i18n/jobXRay"
import { compareTranslations } from "../../i18n/compare"
import { compareCalculatorOffers } from "../../lib/compareOfferHandoff"
import type { OfferCompensation, OfferContract } from "../../lib/compareOffers"
import { fromMonthlyAmount } from "../../lib/salaryPeriod"
import { getTaxRules, type TaxProfile } from "../../config/tax"
import { formatRateDate } from "../../lib/exchangeRates"
import type {
  B2BCalculationResult,
  UoPCalculationResult,
} from "../../lib/taxCalculations"
import type { Translation } from "../../i18n/translations"
import { fmt, fromPLN } from "../../lib/formatting"
import type { Currency, InputType, Lang, SalaryInputPeriod } from "../../types"
import { OfferResultCard } from "./OfferResultCard"
import { RecruiterMessage } from "./RecruiterMessage"
import { Button } from "../ui/Button"
import compareIcon from "../../assets/job-xray/compare.svg"

export interface Results {
  b2b: B2BCalculationResult
  uop: UoPCalculationResult
}
interface DecisionResultsProps {
  importedContract?: OfferContract
  results: Results
  amount: number
  currency: Currency
  inputType: InputType
  period: SalaryInputPeriod
  paidDays: number
  profile: TaxProfile
  rates: Record<string, number>
  rateDate: string
  lang: Lang
  hoursPerMonth: number
  t: Translation
  recruiterMessage: string
  copied: boolean
  onCopy: () => void
}

export function DecisionResults(props: DecisionResultsProps) {
  const [calculationOpen, setCalculationOpen] = useState(false)
  const [handoffFailed, setHandoffFailed] = useState(false)
  const toggleCalculation = () => setCalculationOpen((open) => !open)
  const isRate = props.period === "day" || props.period === "hour"
  const precision = isRate && !Number.isInteger(props.amount) ? 2 : 0
  const target = fmt(props.amount, props.currency, precision, props.t.locale)
  const decisionLabel =
    props.inputType === "net" ? props.t.toTakeHome : props.t.offeredGross
  const { t, profile, paidDays, rateDate } = props
  const taxRules = getTaxRules(props.results.b2b.taxYear)
  const zus = {
    ulgaNaStart: t.start,
    preferential: t.preferential,
    full: t.fullZus,
  }[profile.b2b.zusProfile]
  const ryczalt = (profile.b2b.ryczaltRate * 100).toLocaleString(t.locale, {
    maximumFractionDigits: 1,
  })
  const b2bAssumptions = [
    `${ryczalt}% ${t.ryczaltTerm}`,
    zus,
    t.excludesVat,
  ]
  const uopAssumptions = [
    `KUP ${taxRules.uop.kup[profile.uop.kupType]} PLN`,
    profile.uop.ppkEnabled ? t.ppkEnabled : t.ppkDisabled,
  ]
  const comparison = compareTranslations[props.lang]
  const createOffer = (contract: OfferContract): OfferCompensation => {
    const calculation = contract === "B2B" ? props.results.b2b : props.results.uop
    const grossInPeriod = fromMonthlyAmount(calculation.monthlyGross, props.period, paidDays)
    const grossInCurrency = fromPLN(grossInPeriod, props.currency, props.rates)
    return {
      amount: props.inputType === "gross" ? props.amount : Math.round(grossInCurrency * 100) / 100,
      currency: props.currency,
      period: props.period,
      contract,
      paidDaysPerMonth: paidDays,
    }
  }
  const openComparison = () => {
    setHandoffFailed(!compareCalculatorOffers({ A: createOffer("B2B"), B: createOffer("UoP") }))
  }
  return (
    <section
      className="flex min-w-0 flex-col gap-4"
      aria-labelledby="decision-title"
    >
      <div>
        <h2
          id="decision-title"
          className="font-hero text-[26px] font-semibold leading-[1.12] text-text-primary desktop:text-[28px]"
        >
          {decisionLabel} {target} / {props.t.salaryPeriod[props.period]}
        </h2>
        {props.importedContract && (
          <p className="mt-2 text-sm text-text-secondary">{jobXRayCopy[props.lang].offer.importedContract} {props.importedContract}</p>
        )}
        <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs leading-5 text-text-secondary">
          <li>{t.taxRulesYear(taxRules.year)}</li>
          <li>{t.monthlyAverageBasis}</li>
          {props.period === "day" && <li>{t.paidDaysBasis(paidDays)}</li>}
          <li>
            {rateDate ? (
              <a
                href="https://nbp.pl/statystyka-i-sprawozdawczosc/kursy/tabela-a/"
                target="_blank"
                rel="noreferrer"
                className="underline decoration-dotted underline-offset-2"
              >
                {t.nbpRates}{" · "}
                <time dateTime={rateDate}>
                  {formatRateDate(rateDate, t.locale)}
                </time>
              </a>
            ) : (
              t.fallbackRates
            )}
          </li>
        </ul>
      </div>
      <div className="grid gap-4 desktop:grid-cols-2">
        <OfferResultCard
          contract="B2B"
          calculationOpen={calculationOpen}
          onToggleCalculation={toggleCalculation}
          assumptions={b2bAssumptions}
          calculation={props.results.b2b}
          inputType={props.inputType}
          currency={props.currency}
          period={props.period}
          paidDays={paidDays}
          rates={props.rates}
          hoursPerMonth={props.hoursPerMonth}
          t={props.t}
        />
        <OfferResultCard
          contract="UoP"
          calculationOpen={calculationOpen}
          onToggleCalculation={toggleCalculation}
          assumptions={uopAssumptions}
          calculation={props.results.uop}
          inputType={props.inputType}
          currency={props.currency}
          period={props.period}
          paidDays={paidDays}
          rates={props.rates}
          hoursPerMonth={props.hoursPerMonth}
          t={props.t}
        />
      </div>
      <div className="flex min-w-0 flex-col items-stretch gap-4 desktop:flex-row desktop:items-start">
        <div className="min-w-0 flex-1">
          <RecruiterMessage message={props.recruiterMessage} copied={props.copied} onCopy={props.onCopy} t={t} />
        </div>
        <Button
          variant="gradient"
          className="max-w-full shrink-0 self-end rounded-[10px] desktop:self-start"
          disabled={!Number.isFinite(props.amount) || props.amount <= 0}
          leadingIcon={<img src={compareIcon} alt="" className="size-4 shrink-0 brightness-0 invert" />}
          onClick={openComparison}
        >
          {comparison.compareBoth}
        </Button>
      </div>
      {handoffFailed && <p role="alert" className="text-sm text-danger">{comparison.handoffError}</p>}
    </section>
  )
}
