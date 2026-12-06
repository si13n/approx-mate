import type { Translation } from "../../i18n/translations"
import { fmt, fromPLN } from "../../lib/formatting"
import { fromMonthlyAmount } from "../../lib/salaryPeriod"
import type {
  B2BCalculationResult,
  UoPCalculationResult,
} from "../../lib/taxCalculations"
import type { Currency, InputType, SalaryInputPeriod } from "../../types"
import { Button } from "../ui/Button"
import { MoneyBreakdown } from "./MoneyBreakdown"

interface OfferResultCardProps {
  contract: "B2B" | "UoP"
  calculation: B2BCalculationResult | UoPCalculationResult
  inputType: InputType
  currency: Currency
  period: SalaryInputPeriod
  paidDays: number
  assumptions: string[]
  rates: Record<string, number>
  hoursPerMonth: number
  t: Translation
  calculationOpen: boolean
  onToggleCalculation: () => void
  compareLabel: string
  onCompare?: () => void
}

const currencies: Currency[] = ["PLN", "USD", "EUR"]

export function OfferResultCard({
  contract,
  calculation,
  inputType,
  currency,
  period,
  paidDays,
  assumptions,
  rates,
  hoursPerMonth,
  t,
  calculationOpen,
  onToggleCalculation,
  compareLabel,
  onCompare,
}: OfferResultCardProps) {
  const isB2B = contract === "B2B"
  const { monthlyGross, monthlyNet } = calculation
  const monthlyResult = inputType === "net" ? monthlyGross : monthlyNet
  const periodResult = fromMonthlyAmount(monthlyResult, period, paidDays)
  const grossLabel = isB2B ? t.invoiceLabel : t.grossLabel
  const resultLabel = inputType === "net" ? grossLabel : t.takeHomeLabel
  const precision = period === "hour" || period === "day" ? 2 : 0
  const formatInCurrency = (value: number, unit: Currency, decimals: number) =>
    fmt(fromPLN(value, unit, rates), unit, decimals, t.locale)
  const otherCurrencies = currencies.filter((unit) => unit !== currency)
  const periodEquivalents = (monthly: number) => {
    const value = fromMonthlyAmount(monthly, period, paidDays)
    return otherCurrencies.map((unit) => formatInCurrency(value, unit, precision)).join(" · ")
  }
  const hourlyEquivalents = (monthly: number) =>
    currencies.map((unit) => formatInCurrency(monthly / hoursPerMonth, unit, 2)).join(" · ")
  const tone = isB2B ? "bg-contract-b2b" : "bg-contract-uop"
  const textTone = isB2B ? "text-[#7541f3]" : "text-action"

  return (
    <article
      className={`flex min-w-0 flex-col gap-3 rounded-[16px] p-4 desktop:p-[18px] ${tone}`}
    >
      <h3 className={`font-display text-sm font-medium ${textTone}`}>{contract}</h3>
      <div className="min-w-0">
        <p className="break-words font-display text-[28px] font-bold leading-tight tabular-nums text-text-primary">
          ≈ {formatInCurrency(periodResult, currency, precision)}
        </p>
        <p className="mt-1 text-sm leading-5 text-text-secondary">
          {resultLabel} / {t.salaryPeriod[period]}
        </p>
      </div>
      <p className="text-xs leading-4 text-text-secondary">{assumptions.join(" · ")}</p>
      <MoneyBreakdown calculation={calculation} contract={contract} t={t} expanded={calculationOpen} onToggle={onToggleCalculation}>
        <div className="mt-3 space-y-2 border-t border-border pt-3 text-text-secondary">
          {period !== "month" && (
            <p>
              {t.monthlyAverage} · {formatInCurrency(monthlyResult, currency, 2)} {resultLabel}
            </p>
          )}
          <p className="font-medium text-text-primary">
            {t.otherCurrencies} / {t.salaryPeriod[period]}
          </p>
          <dl className="space-y-1.5">
            <div>
              <dt className="first-letter:uppercase">{grossLabel}</dt>
              <dd className="mt-0.5 break-words tabular-nums">{periodEquivalents(monthlyGross)}</dd>
            </div>
            <div>
              <dt className="first-letter:uppercase">{t.takeHomeLabel}</dt>
              <dd className="mt-0.5 break-words tabular-nums">{periodEquivalents(monthlyNet)}</dd>
            </div>
          </dl>
          {period !== "hour" && (
            <dl className="space-y-1.5">
              <div>
                <dt>{t.grossPerHour}</dt>
                <dd className="mt-0.5 break-words tabular-nums">{hourlyEquivalents(monthlyGross)}</dd>
              </div>
              <div>
                <dt>{t.netPerHour}</dt>
                <dd className="mt-0.5 break-words tabular-nums">{hourlyEquivalents(monthlyNet)}</dd>
              </div>
            </dl>
          )}
          <p>{t.hourlyBasis(hoursPerMonth)}</p>
        </div>
      </MoneyBreakdown>
      {onCompare && (
        <Button variant="ghost" onClick={onCompare} className="mt-auto self-start px-2">
          {compareLabel}
        </Button>
      )}
    </article>
  )
}
