import type { Currency, Lang, SalaryInputPeriod } from "../types"
import type { OfferCompensation, OfferContract } from "./compareOffers"
import { isRecord } from "./jobAnalysis"
import { readOfferConditions, type OfferConditions } from "./offerConditions"

export const jobOfferCurrencies = ["PLN", "EUR", "USD"] as const satisfies readonly Currency[]
export const jobOfferPeriods = ["month", "year", "day", "hour"] as const satisfies readonly SalaryInputPeriod[]
export const jobOfferContracts = ["B2B", "UoP"] as const satisfies readonly OfferContract[]
export const jobAmountKinds = ["gross", "invoice", "net"] as const
export type JobAmountKind = typeof jobAmountKinds[number]
export type CompareSlot = "A" | "B"

export interface ConfirmedJobOffer extends OfferCompensation {
  amountKind: JobAmountKind
  lang: Lang
}

const storageKey = "approxmate.jobOfferHandoff"

export function readCompensationAmount(value: unknown): Pick<OfferCompensation, "amount" | "currency" | "period"> | undefined {
  if (!isRecord(value)) return
  const { amount, currency, period } = value
  if (
    typeof amount === "number" && Number.isFinite(amount) && amount > 0
    && (currency === "PLN" || currency === "EUR" || currency === "USD")
    && (period === "month" || period === "year" || period === "day" || period === "hour")
  ) return { amount, currency, period }
}

export function readOfferCompensation(value: unknown): OfferCompensation | undefined {
  const compensation = readCompensationAmount(value)
  if (!compensation || !isRecord(value)) return
  const { contract, paidDaysPerMonth } = value
  if (
    (contract === "B2B" || contract === "UoP")
    && typeof paidDaysPerMonth === "number" && Number.isInteger(paidDaysPerMonth)
    && paidDaysPerMonth >= 1 && paidDaysPerMonth <= 31
  ) return { ...compensation, contract, paidDaysPerMonth }
}

export function isJobAmountKind(value: unknown): value is JobAmountKind {
  return jobAmountKinds.some((kind) => kind === value)
}

export function readConfirmedJobOffer(value: unknown): ConfirmedJobOffer | undefined {
  const compensation = readOfferCompensation(value)
  if (!compensation || !isRecord(value)) return
  const { amountKind, lang } = value
  if (!isJobAmountKind(amountKind)) return
  if (amountKind !== "net" && amountKind !== (compensation.contract === "B2B" ? "invoice" : "gross")) return
  if (lang !== "en" && lang !== "pl" && lang !== "ua") return
  return { ...compensation, amountKind, lang }
}

type JobOfferDestination = "calculator" | CompareSlot

export function openConfirmedJobOffer(offer: ConfirmedJobOffer, destination: JobOfferDestination, conditions?: OfferConditions): boolean {
  if (offer.amountKind === "net" && destination !== "calculator") return false
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({ offer, destination, conditions: destination === "calculator" ? undefined : conditions }))
  } catch {
    return false
  }
  window.location.assign(destination === "calculator" ? "/calculator?from=job-xray" : "/compare?from=job-xray")
  return true
}

export function takeJobOffer(page: "calculator" | "compare"): { offer: ConfirmedJobOffer; destination: JobOfferDestination; conditions?: OfferConditions } | undefined {
  const url = new URL(window.location.href)
  if (url.searchParams.get("from") !== "job-xray") return
  url.searchParams.delete("from")
  window.history.replaceState(window.history.state, "", url)
  try {
    const stored = sessionStorage.getItem(storageKey)
    sessionStorage.removeItem(storageKey)
    if (!stored) return
    const payload: unknown = JSON.parse(stored)
    if (!isRecord(payload)) return
    const { destination } = payload
    const offer = readConfirmedJobOffer(payload.offer)
    if (!offer || (destination !== "calculator" && destination !== "A" && destination !== "B")) return
    if (page === "calculator" ? destination !== "calculator" : destination === "calculator" || offer.amountKind === "net") return
    return { offer, destination, conditions: page === "compare" ? readOfferConditions(payload.conditions) : undefined }
  } catch {
    // Invalid or blocked session storage leaves the destination editable.
  }
}
