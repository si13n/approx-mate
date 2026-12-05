import type { OfferCompensation, OfferContract } from "./compareOffers"
import { isRecord } from "./jobAnalysis"
import { readOfferCompensation, type CompareSlot } from "./jobOfferHandoff"
import { DEFAULT_PAID_DAYS_PER_MONTH } from "./salaryPeriod"

export interface OfferDraft extends Omit<OfferCompensation, "amount"> {
  amount: string
  paidLeave: string
  unbilledDays: string
}

const key = "approxmate.compareDrafts"

export function emptyOffer(contract: OfferContract): OfferDraft {
  return {
    contract, amount: "", currency: "PLN", period: "month",
    paidDaysPerMonth: DEFAULT_PAID_DAYS_PER_MONTH, paidLeave: "", unbilledDays: "0",
  }
}

function readDraft(value: unknown): OfferDraft | undefined {
  if (!isRecord(value)) return
  const { amount, paidLeave, unbilledDays } = value
  const terms = readOfferCompensation({ ...value, amount: 1 })
  if (terms && typeof amount === "string" && typeof paidLeave === "string" && typeof unbilledDays === "string") {
    return { ...terms, amount, paidLeave, unbilledDays }
  }
}

export function loadCompareDrafts(): Record<CompareSlot, OfferDraft> {
  let stored: unknown
  try {
    stored = JSON.parse(sessionStorage.getItem(key) ?? "null")
  } catch {
    // Comparison can still run with in-memory drafts.
  }
  const drafts = isRecord(stored) ? stored : {}
  return { A: readDraft(drafts.A) ?? emptyOffer("B2B"), B: readDraft(drafts.B) ?? emptyOffer("UoP") }
}

export function saveCompareDrafts(drafts: Record<CompareSlot, OfferDraft>) {
  try {
    sessionStorage.setItem(key, JSON.stringify(drafts))
  } catch {
    // Comparison can still run with in-memory drafts.
  }
}
