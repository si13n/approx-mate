import { describe, expect, it } from "vitest"
import { emptyOffer } from "./compareDrafts"
import { benchmarkMonthlyGross, differenceFromMedian, getBenchmark, marketBenchmarks } from "./marketBenchmark"

describe("historical salary benchmarks", () => {
  const offer = { ...emptyOffer("UoP"), amount: "13900" }

  it("uses the published national median and deciles, with no fabricated group ranges", () => {
    expect(getBenchmark("national")).toEqual({ median: 7404.69, mean: 8944.79, central80: [4561.52, 14350.90] })
    expect(getBenchmark("software")).toEqual({ median: 13900, mean: 15629.51 })
    for (const [group, entry] of Object.entries(marketBenchmarks)) {
      expect(entry.median).toBeGreaterThan(0)
      if (group !== "national") expect(entry).not.toHaveProperty("central80")
    }
  })

  it("normalizes monthly, annual, hourly and daily gross amounts", () => {
    expect(benchmarkMonthlyGross(offer)).toBe(13900)
    expect(benchmarkMonthlyGross({ ...offer, period: "year", amount: "166800" })).toBe(13900)
    expect(benchmarkMonthlyGross({ ...offer, period: "hour", amount: "100" })).toBe(16000)
    expect(benchmarkMonthlyGross({ ...offer, period: "day", amount: "500", paidDaysPerMonth: 18 })).toBe(9000)
  })

  it("rejects unsupported contracts, currencies and invalid amounts", () => {
    expect(benchmarkMonthlyGross({ ...offer, contract: "B2B" })).toBeUndefined()
    expect(benchmarkMonthlyGross({ ...offer, currency: "EUR" })).toBeUndefined()
    for (const amount of ["", "0", "-1", "NaN", "Infinity", "1e308"]) expect(benchmarkMonthlyGross({ ...offer, amount })).toBeUndefined()
  })

  it("compares gross with the median without applying tax or pretending to estimate percentiles", () => {
    const software = getBenchmark("software")
    expect(differenceFromMedian(13900, software)).toBe(0)
    expect(differenceFromMedian(20850, software)).toBeCloseTo(.5)
    expect(differenceFromMedian(6950, software)).toBeCloseTo(-.5)
  })
})
