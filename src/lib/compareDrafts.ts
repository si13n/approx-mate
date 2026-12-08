import type { OfferCompensation, OfferContract } from "./compareOffers"
import { isRecord } from "./jobAnalysis"
import { readOfferCompensation, type CompareSlot } from "./jobOfferHandoff"
import { DEFAULT_PAID_DAYS_PER_MONTH } from "./salaryPeriod"

export interface OfferDraft extends Omit<OfferCompensation, "amount"> {
  amount: string
  paidLeave: string
  unbilledDays: string
}

export type CompareDrafts = Record<CompareSlot, OfferDraft>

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

function readDrafts(value: unknown): Partial<CompareDrafts> {
  if (!isRecord(value)) return {}
  return { A: readDraft(value.A), B: readDraft(value.B) }
}

export function readCompareSnapshot(value: unknown): CompareDrafts | undefined {
  const { A, B } = readDrafts(value)
  if (A && B) return { A, B }
}

export function loadCompareDrafts(): CompareDrafts {
  let stored: unknown
  try {
    stored = JSON.parse(sessionStorage.getItem(key) ?? "null")
  } catch {
    // Comparison can still run with in-memory drafts.
  }
  const { A, B } = readDrafts(stored)
  return { A: A ?? emptyOffer("B2B"), B: B ?? emptyOffer("UoP") }
}

export function saveCompareDrafts(drafts: CompareDrafts) {
  try {
    sessionStorage.setItem(key, JSON.stringify(drafts))
  } catch {
    // Comparison can still run with in-memory drafts.
  }
}
