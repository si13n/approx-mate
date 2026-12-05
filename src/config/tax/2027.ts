import { TAX_2026 } from "./2026"

const forecastMonthlyPay = 10_033
const minimumMonthlyPay = 4_950

function minimumZus(base: number, labourFund: boolean) {
  const contribution = (rate: number) => Math.round(base * rate * 100) / 100
  return {
    socialMonthly: contribution(0.1952) + contribution(0.08) + contribution(0.0167),
    sicknessMonthly: contribution(0.0245),
    labourFundMonthly: labourFund ? contribution(0.0245) : 0,
  }
}

// Keep this out of live calculations until the GUS Q4 2026 figure and ZUS health tiers are published.
export const TAX_2027 = {
  ...TAX_2026,
  status: "pending",
  year: 2027,
  effectiveFrom: "2027-01-01",
  effectiveTo: "2027-12-31",
  verifiedOn: "2026-12-05",
  b2b: {
    ...TAX_2026.b2b,
    zus: {
      ulgaNaStart: TAX_2026.b2b.zus.ulgaNaStart,
      preferential: minimumZus(minimumMonthlyPay * 0.3, false),
      full: minimumZus(forecastMonthlyPay * 0.6, true),
    },
    health: null,
  },
  uop: {
    ...TAX_2026.uop,
    socialContributionAnnualLimit: 300_990,
  },
  sources: {
    ...TAX_2026.sources,
    socialContributionCeiling: "https://eli.gov.pl/eli/MP/2026/1098/ogl",
    minimumWage: "https://eli.gov.pl/eli/DU/2026/1213/ogl",
    pitReformStatus: "https://api.sejm.gov.pl/sejm/term10/processes/3293",
  },
} as const
