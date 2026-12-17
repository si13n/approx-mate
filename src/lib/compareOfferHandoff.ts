import type { OfferCompensation } from "./compareOffers"
import { isRecord } from "./jobAnalysis"
import { readOfferCompensation, type CompareSlot } from "./jobOfferHandoff"

const key = "approxmate.compareOffer"
export type CalculatorOffers = Record<CompareSlot, OfferCompensation>

export function readCalculatorOffers(value: unknown): Partial<CalculatorOffers> | undefined {
  // Support the previous single-offer payload across deployments.
  const legacy = readOfferCompensation(value)
  if (legacy) return { A: legacy }
  if (!isRecord(value)) return
  const A = readOfferCompensation(value.A)
  const B = readOfferCompensation(value.B)
  if (A?.contract === "B2B" && B?.contract === "UoP") return { A, B }
}

export function compareCalculatorOffers(offers: CalculatorOffers): boolean {
  if (!readCalculatorOffers(offers)) return false
  try {
    sessionStorage.setItem(key, JSON.stringify(offers))
  } catch {
    return false
  }
  window.location.assign("/compare?from=calculator")
  return true
}

export function takeCalculatorOffers(): Partial<CalculatorOffers> | undefined {
  const url = new URL(window.location.href)
  if (url.searchParams.get("from") !== "calculator") return

  url.searchParams.delete("from")
  window.history.replaceState(window.history.state, "", url)
  try {
    const stored = sessionStorage.getItem(key)
    sessionStorage.removeItem(key)
    if (!stored) return
    return readCalculatorOffers(JSON.parse(stored))
  } catch {
    // Invalid or unavailable data leaves existing drafts editable.
  }
}
