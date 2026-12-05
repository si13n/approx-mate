import { describe, expect, it } from "vitest"
import { scoreLabel, scoreOffer } from "../src/lib/offerScore"
import { richJobFixture } from "./jobAnalysisFixtures"

describe("Offer Score", () => {
  it("reaches 100 only when every category is fully supported", () => {
    const score = scoreOffer(richJobFixture.expected)
    expect(score.total).toBe(100)
    expect(score.largestGap).toBeUndefined()
    expect(score.categories.map(({ score }) => score)).toEqual([30, 25, 20, 15, 10])
  })

  it("gives no salary points for a conflict and deducts consistency only for conflicts with evidence", () => {
    const score = scoreOffer({
      ...richJobFixture.expected,
      salary: { status: "conflict", evidence: ["16,000 PLN", "20,000 PLN"] },
      location: { status: "ambiguous", evidence: [] },
    })
    expect(score.total).toBe(74)
    expect(score.label).toBe("clear")
    expect(score.largestGap).toBe("compensation")
    expect(score.categories.map(({ score }) => score)).toEqual([10, 25, 17, 15, 7])
  })

  it.each([
    [29, "veryLimited"], [30, "limited"], [49, "limited"], [50, "partial"], [69, "partial"],
    [70, "clear"], [84, "clear"], [85, "veryClear"],
  ] as const)("assigns the expected clarity label at %d", (points, label) => {
    expect(scoreLabel(points)).toBe(label)
  })
})
