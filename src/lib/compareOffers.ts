import type { TaxProfile } from "../config/tax"
import type { Currency, SalaryInputPeriod } from "../types"
import { toPLN } from "./formatting"
import { DEFAULT_PAID_DAYS_PER_MONTH, toMonthlyAmount } from "./salaryPeriod"
import { calculateB2BScenario, calculateUoPScenario, constantIncomeYear } from "./tax/scenarios"

export type OfferContract = "B2B" | "UoP"

export interface OfferCompensation {
  amount: number
  currency: Currency
  period: SalaryInputPeriod
  contract: OfferContract
  paidDaysPerMonth: number
}

export interface ComparisonOffer extends OfferCompensation {
  unbilledDays: number
}

const months = 12

export function annualWorkingDays(offer: Pick<OfferCompensation, "period" | "paidDaysPerMonth">) {
  const daysPerMonth = offer.period === "day" ? offer.paidDaysPerMonth : DEFAULT_PAID_DAYS_PER_MONTH
  return daysPerMonth * months
}

export function estimateComparisonOffer(
  offer: ComparisonOffer,
  profile: TaxProfile,
  rates: Record<string, number>,
) {
  const monthly = toMonthlyAmount(offer.amount, offer.period, offer.paidDaysPerMonth)
  const baselineAnnualGross = toPLN(monthly, offer.currency, rates) * months
  if (!Number.isFinite(baselineAnnualGross) || baselineAnnualGross <= 0) return null

  const days = annualWorkingDays(offer)
  const unbilledDays = offer.contract === "B2B" ? offer.unbilledDays : 0
  if (!Number.isInteger(unbilledDays) || unbilledDays < 0 || unbilledDays > days) return null

  const annualGross = baselineAnnualGross * ((days - unbilledDays) / days)
  const year = constantIncomeYear(annualGross / months, profile)
  // A business can still incur contributions in a year with no invoices.
  const result = offer.contract === "B2B" ? calculateB2BScenario(year) : calculateUoPScenario(year)
  return {
    annualGross,
    annualNet: result.annualNet,
    monthlyAverage: result.annualNet / months,
    unbilledRevenue: baselineAnnualGross - annualGross,
  }
}
