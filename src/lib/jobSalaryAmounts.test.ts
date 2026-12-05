import { describe, expect, it } from "vitest"
import { quotedSalaryAmounts } from "./jobSalaryAmounts"

describe("quoted salary choices", () => {
  it.each([
    ["14 000–18 000 PLN brutto miesięcznie", [14_000, 18_000]],
    ["EUR 80,000–95,000 gross per year", [80_000, 95_000]],
    ["24–28k PLN miesięcznie", [24_000, 28_000]],
    ["100,50–125,75 zł / h", [100.5, 125.75]],
    ["1200 EUR per day plus 20–25 days paid leave", [1200]],
    ["Competitive salary. Five people on the team.", []],
  ] as const)("only suggests quoted amounts for %s", (quote, expected) => {
    expect(quotedSalaryAmounts([quote])).toEqual(expected)
  })
})
