import type { OfferCompensation } from "./compareOffers"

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
    const { amount, contract, currency, period, paidDaysPerMonth } = JSON.parse(stored) as Partial<OfferCompensation>
    if (
      typeof amount === "number" && Number.isFinite(amount) && amount > 0 &&
      (contract === "B2B" || contract === "UoP") &&
      (currency === "PLN" || currency === "USD" || currency === "EUR") &&
      (period === "day" || period === "hour" || period === "month" || period === "year") &&
      typeof paidDaysPerMonth === "number" && Number.isInteger(paidDaysPerMonth) &&
      paidDaysPerMonth >= 1 && paidDaysPerMonth <= 31
    ) {
      return { amount, contract, currency, period, paidDaysPerMonth }
    }
  } catch {
    // Unavailable storage or invalid data leaves both offers editable.
  }
}
