import { describe, expect, it } from "vitest"
import { readCalculatorOffers } from "./compareOfferHandoff"

const A = { amount: 900, contract: "B2B", currency: "EUR", period: "day", paidDaysPerMonth: 18 }
const B = { ...A, contract: "UoP", amount: 1200 }

describe("Calculator comparison handoff", () => {
  it("accepts both validated offers or the legacy single offer", () => {
    expect(readCalculatorOffers({ A, B })).toEqual({ A, B })
    expect(readCalculatorOffers(B)).toEqual({ A: B })
  })

  it("rejects incomplete or malformed pairs atomically", () => {
    for (const value of [null, { A }, { A, B: { ...B, amount: 0 } }, { A: B, B: A }, { A, B: { ...B, currency: "GBP" } }]) {
      expect(readCalculatorOffers(value)).toBeUndefined()
    }
  })
})
