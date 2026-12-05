import { describe, expect, it } from "vitest"
import {
  convertSalaryPeriod,
  fromMonthlyAmount,
  toMonthlyAmount,
} from "./salaryPeriod"

describe("salary period conversion", () => {
  it("normalizes yearly and hourly inputs to a monthly amount", () => {
    expect(toMonthlyAmount(60_000, "year")).toBe(5_000)
    expect(toMonthlyAmount(31.25, "hour")).toBe(5_000)
  })

  it("converts a monthly amount for display", () => {
    expect(fromMonthlyAmount(5_000, "year")).toBe(60_000)
    expect(fromMonthlyAmount(5_000, "hour")).toBe(31.25)
  })

  it("keeps the same monthly value when the selected period changes", () => {
    const yearly = convertSalaryPeriod(5_000, "month", "year")
    expect(toMonthlyAmount(yearly, "year")).toBe(5_000)
  })

  it("uses the selected paid days to and from a daily rate", () => {
    expect(toMonthlyAmount(400, "day")).toBe(8_000)
    expect(toMonthlyAmount(400, "day", 18)).toBe(7_200)
    expect(convertSalaryPeriod(400, "day", "year", 18)).toBe(86_400)
    expect(convertSalaryPeriod(86_400, "year", "day", 18)).toBe(400)
    expect(convertSalaryPeriod(400, "day", "hour", 18)).toBe(45)
  })
})
