import { useState } from "react"
import { jobXRayCopy } from "../../i18n/jobXRay"
import { compareTranslations } from "../../i18n/compare"
import { compareCalculatorOffer } from "../../lib/compareOfferHandoff"
import type { OfferContract } from "../../lib/compareOffers"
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
  recruiterMessage: string
  copied: boolean
  t: Translation
  onCopy: () => void
}

const localeByLanguage = { en: "en-US", pl: "pl-PL", ua: "uk-UA" } satisfies Record<Lang, string>

export function DecisionResults(props: DecisionResultsProps) {
  const [calculationOpen, setCalculationOpen] = useState(false)
  const toggleCalculation = () => setCalculationOpen((open) => !open)
  const isRate = props.period === "day" || props.period === "hour"
  const precision = isRate && !Number.isInteger(props.amount) ? 2 : 0
  const target = fmt(props.amount, props.currency, precision)
  const decisionLabel =
    props.inputType === "net" ? props.t.toTakeHome : props.t.offeredGross
  const { t, profile, paidDays, rateDate } = props
  const taxRules = getTaxRules(props.results.b2b.taxYear)
  const zus = {
    ulgaNaStart: t.start,
    preferential: t.preferential,
    full: t.fullZus,
  }[profile.b2b.zusProfile]
  const ryczalt = (profile.b2b.ryczaltRate * 100).toLocaleString(localeByLanguage[props.lang], {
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
  const compareLabel = props.inputType === "gross" ? comparison.useOffer : comparison.useEstimate
  const openComparison = (contract: OfferContract) => {
    const calculation = contract === "B2B" ? props.results.b2b : props.results.uop
    const grossInPeriod = fromMonthlyAmount(calculation.monthlyGross, props.period, paidDays)
    const grossInCurrency = fromPLN(grossInPeriod, props.currency, props.rates)
    compareCalculatorOffer({
      amount: props.inputType === "gross" ? props.amount : Math.round(grossInCurrency * 100) / 100,
      currency: props.currency,
      period: props.period,
      contract,
      paidDaysPerMonth: paidDays,
    })
  }
  return (
    <section
      className="flex min-w-0 flex-col gap-5"
      aria-labelledby="decision-title"
    >
      <div>
        <h2
          id="decision-title"
          className="font-display text-[26px] font-bold leading-[1.12] text-text-primary desktop:text-[28px]"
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
                  {formatRateDate(rateDate, localeByLanguage[props.lang])}
                </time>
              </a>
            ) : (
              t.fallbackRates
            )}
          </li>
        </ul>
      </div>
      <div className="grid gap-5 desktop:grid-cols-2">
        <OfferResultCard
          contract="B2B"
          calculationOpen={calculationOpen}
          onToggleCalculation={toggleCalculation}
          compareLabel={compareLabel}
          onCompare={props.amount > 0 ? () => openComparison("B2B") : undefined}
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
          compareLabel={compareLabel}
          onCompare={props.amount > 0 ? () => openComparison("UoP") : undefined}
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
      <div>
        <RecruiterMessage
          message={props.recruiterMessage}
          copied={props.copied}
          onCopy={props.onCopy}
          t={props.t}
        />
      </div>
    </section>
  )
}
