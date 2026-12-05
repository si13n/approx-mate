import { MAX_MONTHLY_PLN_SLIDER_AMOUNT } from "./salaryPeriod"

export const HOME_GROSS_MIN = 5_000

const storageKey = "approxmate.homeCalculatorScenario"
const calculatorPath = "/calculator"

export interface HomeCalculatorScenario {
  amount: number
  currency: "PLN"
  period: "month"
  type: "gross"
}

export function isHomeGrossAmount(amount: unknown): amount is number {
  return (
    typeof amount === "number" &&
    Number.isInteger(amount) &&
    amount >= HOME_GROSS_MIN &&
    amount <= MAX_MONTHLY_PLN_SLIDER_AMOUNT
  )
}

export function openCalculatorWithHomeGross(amount: number): void {
  const scenario: HomeCalculatorScenario = {
    amount,
    currency: "PLN",
    period: "month",
    type: "gross",
  }
  let destination = calculatorPath

  try {
    sessionStorage.setItem(storageKey, JSON.stringify(scenario))
    destination = `${calculatorPath}?from=home`
  } catch {
    // The calculator still works when the browser blocks session storage.
  }

  window.location.assign(destination)
}

export function takeHomeCalculatorScenario(): HomeCalculatorScenario | undefined {
  const url = new URL(window.location.href)
  if (url.searchParams.get("from") !== "home") return

  url.searchParams.delete("from")
  window.history.replaceState(window.history.state, "", url)

  try {
    const stored = sessionStorage.getItem(storageKey)
    if (stored === null) return

    sessionStorage.removeItem(storageKey)
    const scenario = JSON.parse(stored) as Partial<HomeCalculatorScenario> | null

    if (
      isHomeGrossAmount(scenario?.amount) &&
      scenario.currency === "PLN" &&
      scenario.period === "month" &&
      scenario.type === "gross"
    ) {
      return {
        amount: scenario.amount,
        currency: scenario.currency,
        period: scenario.period,
        type: scenario.type,
      }
    }
  } catch {
    // Missing storage access or malformed data falls back to the calculator defaults.
  }
}
