import { expect, it } from "vitest"
import { richJobFixture } from "../../worker/jobAnalysisFixtures"
import { createJobShareCard } from "./jobShareCard"
import { scoreOffer } from "./offerScore"

it("exports only localized fact statuses and the existing offer score", () => {
  const analysis = {
    ...richJobFixture.expected,
    workMode: { status: "ambiguous" as const, evidence: ["Private office address"] },
    contract: { status: "conflict" as const, evidence: ["Private contract text"] },
    details: {
      ...richJobFixture.expected.details,
      facts: {
        ...richJobFixture.expected.details.facts,
        hiring: { status: "present" as const, evidence: [] },
      },
    },
  }

  expect(createJobShareCard(analysis, "en")).toEqual({
    score: scoreOffer(analysis).total,
    heading: "Offer Score",
    rating: "Clear",
    description: "Measures how clear, complete and consistent the vacancy is.",
    rows: [
      { label: "Work mode", status: "ambiguous", text: "Needs clarification" },
      { label: "Contract", status: "conflict", text: "Conflicting information" },
      { label: "Hiring process", status: "not_mentioned", text: "Not stated" },
    ],
    url: "approxmate.me/job-xray",
  })
})
