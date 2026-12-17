import type { CSSProperties } from "react"
import type { TaxProfile } from "../../config/tax"
import type { Translation } from "../../i18n/translations"
import { SYM } from "../../lib/formatting"
import { fromMonthlyAmount, MAX_MONTHLY_PLN_SLIDER_AMOUNT } from "../../lib/salaryPeriod"
import type { Currency, InputType, SalaryInputPeriod } from "../../types"
import { Button } from "../ui/Button"

export interface QuickScenario {
  label: string
  amount: number
  currency: Currency
  type: InputType
  period: SalaryInputPeriod
}

interface TargetPanelProps {
  rawAmount: string
  amount: number
  currency: Currency
  inputType: InputType
  period: SalaryInputPeriod
  paidDays: number
  sliderValue: number
  profile: TaxProfile
  quickScenarios: QuickScenario[]
  t: Translation
  onAmountChange: (value: string) => void
  onSliderChange: (value: number) => void
  onCurrencyChange: (currency: Currency) => void
  onInputTypeChange: (type: InputType) => void
  onPeriodChange: (period: SalaryInputPeriod) => void
  onPaidDaysChange: (days: number) => void
  onQuickScenario: (scenario: QuickScenario) => void
  onEditProfile: () => void
}

const paidDayOptions = Array.from({ length: 31 }, (_, index) => index + 1)
const sliderSteps: Record<SalaryInputPeriod, number> = {
  hour: 1,
  day: 1,
  month: 100,
  year: 1200,
}

function formatEditableAmount(value: string, locale: string, separator: string) {
  if (!value) return ""
  const [whole = "", decimal] = value.split(".")
  const formattedWhole = Number(whole || 0).toLocaleString(locale)
  return decimal === undefined ? formattedWhole : `${formattedWhole}${separator}${decimal}`
}

export function TargetPanel(props: TargetPanelProps) {
  const locale = props.t.locale
  const decimalSeparator = locale === "en-US" ? "." : ","
  const monthlyMin = 1_000
  const monthlyMax = props.currency === "PLN" ? MAX_MONTHLY_PLN_SLIDER_AMOUNT : 10_000
  const minimum = fromMonthlyAmount(monthlyMin, props.period, props.paidDays)
  const maximum = fromMonthlyAmount(monthlyMax, props.period, props.paidDays)
  const sliderMin = props.period === "day" ? Math.ceil(minimum) : minimum
  const sliderMax = props.period === "day" ? Math.floor(maximum) : maximum
  const sliderStep = sliderSteps[props.period]
  const progress =
    ((Math.min(Math.max(props.sliderValue, sliderMin), sliderMax) - sliderMin) /
      (sliderMax - sliderMin)) *
    100
  const zusLabel = {
    ulgaNaStart: props.t.start,
    preferential: props.t.preferential,
    full: props.t.fullZus,
  }[props.profile.b2b.zusProfile]
  const rateLabel = `${(props.profile.b2b.ryczaltRate * 100).toLocaleString(locale, { maximumFractionDigits: 1 })}% ${props.t.ryczaltTerm}`
  const uopLabel =
    props.profile.uop.kupType === "standard"
      ? props.t.standardUop
      : props.t.commuterUop

  const setAmount = (value: string) => {
    const decimalValue = decimalSeparator === "." ? value.replace(/,/g, "")
      : value.includes(",") ? value.replace(/\./g, "").replace(",", ".") : value
    const normalized = decimalValue.replace(/[^\d.]/g, "")
    const [whole = "", ...decimals] = normalized.split(".")
    const next = decimals.length
      ? `${whole}.${decimals.join("").slice(0, 2)}`
      : whole
    props.onAmountChange(next)
    props.onSliderChange(Number(next) || 0)
  }

  return (
    <section
      className="flex min-w-0 flex-col gap-5"
      aria-label={props.t.targetQuestion}
    >
      <div
        role="radiogroup"
        aria-label={props.t.targetQuestion}
        className="grid grid-cols-2 gap-2"
      >
        {([
          ["net", props.t.takeHomeTargetMode],
          ["gross", props.t.offeredPayMode],
        ] as const).map(([value, label]) => (
          <label key={value} className="relative min-w-0 cursor-pointer">
            <input
              className="peer sr-only"
              name="salary-calculation-mode"
              type="radio"
              value={value}
              checked={props.inputType === value}
              onChange={() => props.onInputTypeChange(value)}
            />
            <span className="flex h-full min-h-11 items-center rounded-[10px] border border-border-subtle px-3 py-2.5 text-left text-sm font-semibold leading-5 text-text-primary transition-colors hover:bg-white/70 peer-checked:border-[#bdd7f5] peer-checked:bg-[#e6f2ff] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary">
              {label}
            </span>
          </label>
        ))}
      </div>

      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-[72px] min-w-0 flex-1 items-center rounded-[12px] border border-border-subtle bg-white px-3.5">
          {SYM[props.currency] && (
            <span
              className="font-display text-[38px] font-bold leading-none text-text-primary"
              aria-hidden="true"
            >
              {SYM[props.currency]}
            </span>
          )}
          <label htmlFor="target-amount" className="sr-only">
            {props.t.amount}
          </label>
          <input
            id="target-amount"
            type="text"
            inputMode="decimal"
            value={formatEditableAmount(props.rawAmount, locale, decimalSeparator)}
            onChange={(event) => setAmount(event.target.value)}
            className="min-w-0 flex-1 bg-transparent font-display text-[38px] font-bold leading-none tabular-nums text-text-primary outline-none"
          />
        </div>

        <div className="flex shrink-0 items-center gap-3 text-[13px] font-medium text-text-secondary">
          <label className="relative">
            <span className="sr-only">{props.t.currency}</span>
            <select
              value={props.currency}
              onChange={(event) =>
                props.onCurrencyChange(event.target.value as Currency)
              }
              className="min-h-11 min-w-11 appearance-none bg-transparent py-2 pl-0 pr-3.5 outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="PLN">PLN</option>
            </select>
            <span
              className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-[10px]"
              aria-hidden="true"
            >
              ⌄
            </span>
          </label>
          <label className="relative">
            <span className="sr-only">
              {props.t.salaryPeriodLabel}
            </span>
            <select
              value={props.period}
              onChange={(event) =>
                props.onPeriodChange(event.target.value as SalaryInputPeriod)
              }
              className="min-h-11 min-w-11 max-w-[80px] appearance-none bg-transparent py-2 pl-0 pr-3.5 outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <option value="month">{props.t.salaryPeriod.month}</option>
              <option value="year">{props.t.salaryPeriod.year}</option>
              <option value="hour">{props.t.salaryPeriod.hour}</option>
              <option value="day">{props.t.salaryPeriod.day}</option>
            </select>
            <span
              className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-[10px]"
              aria-hidden="true"
            >
              ⌄
            </span>
          </label>
        </div>
      </div>

      {props.period === "day" && (
        <label className="flex items-center justify-between gap-2 text-sm text-text-secondary">
          {props.t.paidDaysPerMonth}
          <select
            className="min-h-11 rounded-control border border-border-subtle bg-white px-2 text-text-primary focus-visible:outline-2 focus-visible:outline-primary"
            value={props.paidDays}
            onChange={(event) => props.onPaidDaysChange(Number(event.target.value))}
          >
            {paidDayOptions.map((days) => <option key={days}>{days}</option>)}
          </select>
        </label>
      )}

      <input
        id="quick-amount"
        type="range"
        min={sliderMin}
        max={sliderMax}
        step={sliderStep}
        value={Math.min(Math.max(props.sliderValue, sliderMin), sliderMax)}
        onChange={(event) => {
          const value = Math.round(Number(event.target.value) * 100) / 100
          props.onSliderChange(value)
          props.onAmountChange(String(value))
        }}
        aria-label={props.t.quickAmount}
        className="range-input w-full focus-visible:outline-2 focus-visible:outline-primary"
        style={{ "--range-progress": `${progress}%` } as CSSProperties}
      />

      <div>
        <p className="mb-2 text-xs font-medium leading-[18px] text-text-secondary">
          {props.t.quickScenarios}
        </p>
        <div className="grid grid-cols-[0.75fr_0.75fr_1.3fr_1.1fr] gap-1.5">
          {props.quickScenarios.map((scenario) => {
            const selected =
              props.amount === scenario.amount &&
              props.currency === scenario.currency &&
              props.inputType === scenario.type &&
              props.period === scenario.period
            return (
              <button
                key={scenario.label}
                type="button"
                onClick={() => props.onQuickScenario(scenario)}
                className={`min-h-11 min-w-0 whitespace-nowrap rounded-[10px] border px-1 text-[10px] font-normal transition-colors focus-visible:outline-2 focus-visible:outline-primary min-[360px]:text-[11px] desktop:text-xs ${
                  selected
                    ? "border-[#bdd7f5] bg-[#eef6ff] text-text-primary"
                    : "border-border-subtle bg-white text-text-secondary hover:border-[#aeb9d5]"
                }`}
              >
                {scenario.label}
              </button>
            )
          })}
        </div>
      </div>

      <div data-tax-profile className="rounded-card border border-primary-border/60 bg-primary-subtle p-3">
        <div className="flex flex-wrap items-center justify-between gap-x-2">
          <h3 className="text-sm font-semibold text-text-primary tablet:text-[15px]">
            {props.t.taxProfile}
          </h3>
          <Button variant="ghost" onClick={props.onEditProfile} className="max-w-full px-0 text-left">
            <span className="underline decoration-dashed underline-offset-4">
              {props.t.editTaxProfile}
            </span>
          </Button>
        </div>
        <p className="text-xs leading-5 text-text-secondary">
          {rateLabel} · {zusLabel} · {uopLabel}
          {props.profile.uop.ppkEnabled ? " · PPK" : ""}
        </p>
      </div>
    </section>
  )
}
