import { describe, expect, it } from "vitest"
import { DEFAULT_TAX_PROFILE } from "../config/tax"
import { estimateComparisonOffer, type ComparisonOffer } from "./compareOffers"
import { calculateB2BFromGross, calculateUoPFromGross } from "./taxCalculations"

const rates = { PLN_PLN: 1, EUR_PLN: 4.2, USD_PLN: 4 }

function estimate(changes: Partial<ComparisonOffer>) {
  return estimateComparisonOffer({
    amount: 20_000,
    currency: "PLN",
    period: "month",
    contract: "B2B",
    paidDaysPerMonth: 20,
    unbilledDays: 0,
    ...changes,
  }, DEFAULT_TAX_PROFILE, rates)
}

describe("annual comparison", () => {
  it("normalizes periods and currencies on the same PLN basis", () => {
    const monthly = estimate({ amount: 33_600 })
    expect(estimate({ period: "day", amount: 400, currency: "EUR" })).toEqual(monthly)
    expect(estimate({ period: "hour", amount: 50, currency: "EUR" })).toEqual(monthly)
    expect(estimate({ period: "year", amount: 403_200 })).toEqual(monthly)
  })

  it("subtracts foregone invoices before running the B2B tax calculation", () => {
    const original = estimate({ amount: 28_000 })
    const adjusted = estimate({ amount: 28_000, unbilledDays: 20 })
    expect(adjusted?.annualGross).toBeCloseTo(308_000, 2)
    expect(adjusted?.unbilledRevenue).toBeCloseTo(28_000, 2)
    expect(adjusted?.annualNet).toBeCloseTo(calculateB2BFromGross(308_000 / 12, DEFAULT_TAX_PROFILE).annualNet, 2)
    expect(adjusted!.annualNet).toBeLessThan(original!.annualNet)
  })

  it("keeps UoP gross intact and calculates it with the UoP rules", () => {
    const result = estimate({ contract: "UoP", unbilledDays: 10 })
    expect(result?.annualGross).toBe(240_000)
    expect(result?.unbilledRevenue).toBe(0)
    expect(result?.annualNet).toBe(calculateUoPFromGross(20_000, DEFAULT_TAX_PROFILE).annualNet)
  })

  it("uses the daily schedule to price each unbilled day", () => {
    const result = estimate({ period: "day", paidDaysPerMonth: 18, amount: 400, currency: "EUR", unbilledDays: 5 })
    expect(result?.unbilledRevenue).toBeCloseTo(5 * 400 * 4.2, 2)
    expect(result?.annualGross).toBeCloseTo((216 - 5) * 400 * 4.2, 2)
  })

  it("keeps the business contributions when all working days are unbilled", () => {
    const result = estimate({ unbilledDays: 240 })
    expect(result?.annualGross).toBe(0)
    expect(result?.annualNet).toBeLessThan(0)
  })

  it("rejects unsupported input before producing a result", () => {
    expect(estimate({ amount: 0 })).toBeNull()
    expect(estimate({ amount: Infinity })).toBeNull()
    expect(estimate({ unbilledDays: 1.5 })).toBeNull()
    expect(estimate({ unbilledDays: 241 })).toBeNull()
  })
})
