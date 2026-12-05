import type { TaxProfile } from "../../config/tax"
import type { OfferContract } from "../../lib/compareOffers"
import type { Translation } from "../../i18n/translations"
import type { Currency, InputType, Lang, SalaryInputPeriod } from "../../types"
import { DecisionResults, type Results } from "./DecisionResults"
import { TargetPanel, type QuickScenario } from "./TargetPanel"

interface CalculatorWorkspaceProps {
  importedContract?: OfferContract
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
  rates: Record<string, number>
  rateDate: string
  lang: Lang
  results: Results
  hoursPerMonth: number
  recruiterMessage: string
  copied: boolean
  onAmountChange: (value: string) => void
  onSliderChange: (value: number) => void
  onCurrencyChange: (currency: Currency) => void
  onInputTypeChange: (type: InputType) => void
  onPeriodChange: (period: SalaryInputPeriod) => void
  onPaidDaysChange: (days: number) => void
  onQuickScenario: (scenario: QuickScenario) => void
  onEditProfile: () => void
  onCopy: () => void
}

export function CalculatorWorkspace(props: CalculatorWorkspaceProps) {
  return (
    <main className="grid min-w-0 gap-10 pt-3 desktop:grid-cols-[336px_minmax(0,848px)] desktop:gap-16 desktop:pt-5">
      <div className="min-w-0 desktop:w-[336px]">
        <TargetPanel {...props} />
      </div>
      <div className="min-w-0">
        <DecisionResults
          importedContract={props.importedContract}
          results={props.results}
          amount={props.amount}
          currency={props.currency}
          inputType={props.inputType}
          period={props.period}
          paidDays={props.paidDays}
          profile={props.profile}
          rates={props.rates}
          rateDate={props.rateDate}
          lang={props.lang}
          hoursPerMonth={props.hoursPerMonth}
          recruiterMessage={props.recruiterMessage}
          copied={props.copied}
          t={props.t}
          onCopy={props.onCopy}
        />
      </div>
    </main>
  )
}
