import { readCompareSnapshot, type CompareDrafts, type OfferDraft } from "./compareDrafts"
import { annualWorkingDays } from "./compareOffers"
import { isRecord } from "./jobAnalysis"
import { toMonthlyAmount } from "./salaryPeriod"

export interface SavedComparison {
  id: string
  name?: string
  savedAt: number
  offers: CompareDrafts
}

export function createSavedComparisonExport(comparisons: readonly SavedComparison[]) {
  return { version: 1 as const, comparisons }
}

const decimalInput = /^-?(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)(?:e[+-]?[0-9]+)?$/i

export function isSavedComparisonId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9._-]{1,128}$/.test(value)
}

export function readSavedComparison(id: string, value: unknown): SavedComparison | undefined {
  if (!isRecord(value)) return
  const { name, savedAt } = value
  const offers = readCompareSnapshot(value.offers)
  if (offers && typeof savedAt === "number" && Number.isFinite(new Date(savedAt).getTime())) {
    return { id, name: typeof name === "string" && name.trim() && name.length <= 80 ? name : undefined, savedAt, offers }
  }
}

function validOffer(offer: OfferDraft): boolean {
  const { period, paidDaysPerMonth } = offer
  const amount = Number(offer.amount)
  const annual = toMonthlyAmount(amount, period, paidDaysPerMonth) * 12
  const unbilled = Number(offer.unbilledDays)
  return decimalInput.test(offer.amount) && Number.isFinite(annual) && annual > 0
    && (offer.paidLeave === "" || (decimalInput.test(offer.paidLeave) && Number.isFinite(Number(offer.paidLeave))))
    && (offer.unbilledDays === "" || (decimalInput.test(offer.unbilledDays) && Number.isFinite(unbilled)))
    && (offer.contract !== "B2B" || (Number.isInteger(unbilled) && unbilled >= 0 && unbilled <= annualWorkingDays(offer)))
}

export function readSavedComparisonImportEntry(value: unknown): SavedComparison | undefined {
  if (!isRecord(value) || !isSavedComparisonId(value.id)) return
  const entry = readSavedComparison(value.id, value)
  if (entry && Number.isSafeInteger(entry.savedAt) && entry.savedAt >= 0
    && (value.name === undefined || entry.name !== undefined) && validOffer(entry.offers.A) && validOffer(entry.offers.B)) {
    return entry
  }
}
