import type { OfferCompensation } from "./compareOffers"
import { readOfferCompensation } from "./jobOfferHandoff"

const key = "approxmate.compareOffer"
const destination = "/compare"

export function compareCalculatorOffer(offer: OfferCompensation) {
  let href = destination
  try {
    sessionStorage.setItem(key, JSON.stringify(offer))
    href = "/compare?from=calculator"
  } catch {
    // Direct comparison is also available when storage is disabled.
  }
  window.location.assign(href)
}

export function takeCalculatorOffer(): OfferCompensation | undefined {
  const url = new URL(window.location.href)
  if (url.searchParams.get("from") !== "calculator") return

  url.searchParams.delete("from")
  window.history.replaceState(window.history.state, "", url)

  try {
    const stored = sessionStorage.getItem(key)
    if (!stored) return
    sessionStorage.removeItem(key)
    return readOfferCompensation(JSON.parse(stored))
  } catch {
    // Unavailable storage or invalid data leaves both offers editable.
  }
}
