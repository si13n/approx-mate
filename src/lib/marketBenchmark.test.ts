import { describe, expect, it } from "vitest"
import { emptyOffer } from "./compareDrafts"
import { benchmarkMonthlyGross, differenceFromMedian, getBenchmark, isRegisterBenchmark, marketBenchmarks, registerBenchmarkSource, regionalBenchmarkSource, benchmarkSourceKind } from "./marketBenchmark"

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

  it("keeps the June 2026 register medians separate from 2024 occupation data", () => {
    expect(registerBenchmarkSource.period).toBe("2026-06")
    expect(registerBenchmarkSource.published).toBe("2026-12-02")
    expect(getBenchmark("national2026")).toEqual({ median: 7574.76 })
    expect(getBenchmark("smallEmployer2026")).toEqual({ median: 4806 })
    expect(getBenchmark("largeEmployer2026")).toEqual({ median: 8700 })
    expect(isRegisterBenchmark("national2026")).toBe(true)
    expect(isRegisterBenchmark("smallEmployer2026")).toBe(true)
    expect(isRegisterBenchmark("largeEmployer2026")).toBe(true)
    expect(isRegisterBenchmark("national")).toBe(false)
    expect(isRegisterBenchmark("software")).toBe(false)
    expect(differenceFromMedian(13050, getBenchmark("largeEmployer2026"))).toBeCloseTo(.5)
  })

  it("keeps residence-based December 2025 regional values separate and does not infer a range", () => {
    expect(regionalBenchmarkSource.period).toBe("2025-12")
    expect(regionalBenchmarkSource.published).toBe("2026-08-12")
    expect(regionalBenchmarkSource.acquired).toBe("2026-12-19")
    expect(getBenchmark("mazowieckie2025")).toEqual({ median: 8988.56, mean: 11701.77 })
    expect(getBenchmark("warsaw2025")).toEqual({ median: 10810, mean: 14205.76 })
    expect(benchmarkSourceKind("warsaw2025")).toBe("regional")
    expect(benchmarkSourceKind("mazowieckie2025")).toBe("regional")
    expect(benchmarkSourceKind("national2026")).toBe("register")
    expect(benchmarkSourceKind("national")).toBe("occupation")
    expect(differenceFromMedian(16215, getBenchmark("warsaw2025"))).toBeCloseTo(.5)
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
