import { getTaxRules, type TaxProfile } from "../../config/tax"
import { formatRateDate } from "../../lib/exchangeRates"
import type {
  B2BCalculationResult,
  UoPCalculationResult,
} from "../../lib/taxCalculations"
import type { Translation } from "../../i18n/translations"
import { fmt, fromPLN, toPLN } from "../../lib/formatting"
import type { Currency, InputType, Lang, SalaryInputPeriod } from "../../types"
import { OfferResultCard } from "./OfferResultCard"
import { RecruiterMessage } from "./RecruiterMessage"

export interface Results {
  b2b: B2BCalculationResult
  uop: UoPCalculationResult
}
interface DecisionResultsProps {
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
  const dailyPrecision = props.period === "day" && !Number.isInteger(props.amount) ? 2 : 0
  const target = fmt(props.amount, props.currency, dailyPrecision)
  const targetPLN = toPLN(props.amount, props.currency, props.rates)
  const targetConversions = (["PLN", "USD", "EUR"] as Currency[])
    .filter((currency) => currency !== props.currency)
    .map((currency) => fmt(fromPLN(targetPLN, currency, props.rates), currency))
    .join(" · ")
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
        <p className="mt-2 text-sm text-text-secondary desktop:text-base">
          {targetConversions}
        </p>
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
          assumptions={b2bAssumptions}
          calculation={props.results.b2b}
          inputType={props.inputType}
          period={props.period}
          paidDays={paidDays}
          rates={props.rates}
          hoursPerMonth={props.hoursPerMonth}
          t={props.t}
        />
        <OfferResultCard
          contract="UoP"
          assumptions={uopAssumptions}
          calculation={props.results.uop}
          inputType={props.inputType}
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
