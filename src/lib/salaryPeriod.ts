import type { SalaryInputPeriod } from "../types"

export const HOURS_PER_MONTH = 160
export const DEFAULT_PAID_DAYS_PER_MONTH = 20
export const MAX_MONTHLY_PLN_SLIDER_AMOUNT = 100_000

export function toMonthlyAmount(
  amount: number,
  period: SalaryInputPeriod,
  paidDays = DEFAULT_PAID_DAYS_PER_MONTH,
) {
  if (period === "day") return amount * paidDays
  if (period === "hour") return amount * HOURS_PER_MONTH
  if (period === "year") return amount / 12
  return amount
}

export function fromMonthlyAmount(
  amount: number,
  period: SalaryInputPeriod,
  paidDays = DEFAULT_PAID_DAYS_PER_MONTH,
) {
  if (period === "day") return amount / paidDays
  if (period === "hour") return amount / HOURS_PER_MONTH
  if (period === "year") return amount * 12
  return amount
}

export function convertSalaryPeriod(
  amount: number,
  from: SalaryInputPeriod,
  to: SalaryInputPeriod,
  paidDays = DEFAULT_PAID_DAYS_PER_MONTH,
) {
  return fromMonthlyAmount(toMonthlyAmount(amount, from, paidDays), to, paidDays)
}
