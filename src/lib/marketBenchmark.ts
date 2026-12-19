import type { OfferDraft } from "./compareDrafts"
import { toMonthlyAmount } from "./salaryPeriod"

// Statistics Poland, Structure of wages and salaries by occupations for October 2024,
// pp. 11–12, 22–23, 29–30. Directly transcribed aggregate figures, no extrapolation.
export const benchmarkSource = {
  url: "https://stat.gov.pl/obszary-tematyczne/rynek-pracy/pracujacy-zatrudnieni-wynagrodzenia-koszty-pracy/struktura-wynagrodzen-wedlug-zawodow-za-pazdziernik-2024-r-,4,12.html",
  period: "2024-10",
  published: "2026-02-10",
  acquired: "2026-12-17",
} as const

// Separate monthly register survey; the population is not the 2024 occupation sample.
export const registerBenchmarkSource = {
  url: "https://stat.gov.pl/en/topics/labour-market/working-employed-wages-and-salaries-cost-of-labour/distribution-of-wages-and-salaries-in-the-national-economy-in-june-2026,25,30.html",
  period: "2026-06",
  published: "2026-12-02",
  acquired: "2026-12-17",
} as const

// Separate regional administrative-register publication grouped by employees' residence.
export const regionalBenchmarkSource = {
  url: "https://warszawa.stat.gov.pl/opracowania-biezace/opracowania-sygnalne/praca-wynagrodzenie/rozklad-wynagrodzen-w-gospodarce-narodowej-w-wojewodztwie-mazowieckim-w-grudniu-2025-r-%2C13%2C2.html",
  period: "2025-12",
  published: "2026-08-12",
  acquired: "2026-12-19",
} as const

type Benchmark = { median: number; mean?: number; central80?: readonly [number, number] }

export const occupationBenchmarks = {
  national: { median: 7404.69, mean: 8944.79, central80: [4561.52, 14350.90] },
  software: { median: 13900, mean: 15629.51 },
  ictManagers: { median: 19714.50, mean: 21489.76 },
  executives: { median: 18230, mean: 22911.90 },
  medical: { median: 15451.20, mean: 17440.10 },
  legal: { median: 14744.66, mean: 15876.14 },
  officials: { median: 16276.79, mean: 16383.78 },
  hairBeauty: { median: 4300, mean: 4881.43 },
  forestry: { median: 4300, mean: 4911.33 },
  hospitality: { median: 4711.94, mean: 5227.59 },
  protective: { median: 4673.60 },
  textile: { median: 4963.02 },
} as const satisfies Record<string, Benchmark>

export const registerBenchmarks = {
  national2026: { median: 7574.76 },
  smallEmployer2026: { median: 4806 },
  largeEmployer2026: { median: 8700 },
} as const satisfies Record<string, Benchmark>

// Report pp. 1, 3–4. Residence-based aggregates, not employer location or role.
export const regionalBenchmarks = {
  mazowieckie2025: { median: 8988.56, mean: 11701.77 },
  warsaw2025: { median: 10810, mean: 14205.76 },
} as const satisfies Record<string, Benchmark>

export const marketBenchmarks = { ...registerBenchmarks, ...regionalBenchmarks, ...occupationBenchmarks }
export type BenchmarkGroup = keyof typeof marketBenchmarks

export function isRegisterBenchmark(group: BenchmarkGroup): boolean {
  return Object.prototype.hasOwnProperty.call(registerBenchmarks, group)
}

export function benchmarkSourceKind(group: BenchmarkGroup): "register" | "regional" | "occupation" {
  if (isRegisterBenchmark(group)) return "register"
  if (Object.prototype.hasOwnProperty.call(regionalBenchmarks, group)) return "regional"
  return "occupation"
}

export function getBenchmark(group: BenchmarkGroup): Benchmark {
  return marketBenchmarks[group]
}

export function benchmarkMonthlyGross(offer: OfferDraft): number | undefined {
  if (offer.contract !== "UoP" || offer.currency !== "PLN") return
  const amount = toMonthlyAmount(Number(offer.amount), offer.period, offer.paidDaysPerMonth)
  if (Number.isFinite(amount * 100) && amount > 0) return amount
}

export function differenceFromMedian(monthly: number, benchmark: Benchmark): number {
  return monthly / benchmark.median - 1
}
