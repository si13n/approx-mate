import { TAX_2026 } from "./2026"
import { TAX_2027 } from "./2027"
import type { TaxProfile, TaxYearRules } from "./types"

export type { TaxProfile, TaxYearRules, TaxBracket, B2BZUSProfile, UoPKUPType } from "./types"
export const CURRENT_TAX_YEAR = 2026
const TAX_RULES_BY_YEAR: Readonly<Partial<Record<number, TaxYearRules | typeof TAX_2027>>> = {
  2026: TAX_2026,
  2027: TAX_2027,
}
export function getTaxRules(year: number = CURRENT_TAX_YEAR): TaxYearRules {
  const rules = TAX_RULES_BY_YEAR[year]
  if (!rules) throw new RangeError(`Unsupported tax year: ${year}`)
  if ("status" in rules) {
    throw new RangeError(`Unsupported tax year: ${year} (awaiting B2B health contributions)`)
  }
  return rules
}
export const DEFAULT_TAX_RULES = getTaxRules()
export const DEFAULT_TAX_PROFILE: TaxProfile = {
  b2b: { ryczaltRate: DEFAULT_TAX_RULES.b2b.defaultRate, zusProfile: "full", sicknesInsurance: false },
  uop: { kupType: "standard", ppkEnabled: false },
}
