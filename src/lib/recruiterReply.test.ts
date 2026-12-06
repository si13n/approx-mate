import { expect, it } from "vitest"
import { richJobFixture } from "../../worker/jobAnalysisFixtures"
import { clarifyRecruiterReply, negotiateRecruiterReply, readReplyTarget } from "./recruiterReply"
import type { ConfirmedJobOffer } from "./jobOfferHandoff"

it("attributes an intact range to the listing and asks only about unclear terms", () => {
  const analysis = richJobFixture.expected
  expect(clarifyRecruiterReply(analysis, "en")).toBe(
    "Hi, thanks for sharing the role.\n\nCould you confirm the advertised range of 16,000–20,000 PLN?",
  )
  const conflict = {
    ...analysis,
    salary: { status: "conflict" as const, evidence: ["16,000 PLN gross", "20,000 PLN gross"] },
    contract: { status: "not_mentioned" as const, evidence: [] },
    details: { ...analysis.details, facts: { ...analysis.details.facts, salaryBasis: { status: "ambiguous" as const, evidence: [] } } },
  }
  expect(clarifyRecruiterReply(conflict, "en")).toBe(
    "Hi, thanks for sharing the role.\n\nCould you share the compensation range for this role? Is the amount gross pay, take-home pay, or an invoice amount excluding VAT? Which contract type applies?",
  )
})

it("validates a candidate target and keeps its basis distinct from a confirmed current offer", () => {
  expect(readReplyTarget("600", "USD", "", "invoice")).toBeUndefined()
  expect(readReplyTarget("600", "USD", "day", "")).toBeUndefined()
  expect(readReplyTarget("0", "USD", "day", "invoice")).toBeUndefined()
  expect(readReplyTarget("Infinity", "USD", "day", "invoice")).toBeUndefined()
  const target = readReplyTarget("600.45", "USD", "day", "invoice")!
  const offer: ConfirmedJobOffer = {
    amount: 14_000, currency: "PLN", period: "month", contract: "UoP", paidDaysPerMonth: 20, amountKind: "net", lang: "en",
  }
  expect(negotiateRecruiterReply(target, "en")).toBe(
    "Hi, thanks for sharing the role.\n\nWould you be open to 600.45 USD per day (invoiced before tax, excluding VAT)?",
  )
  expect(negotiateRecruiterReply(target, "en", offer)).toBe(
    "Hi, thanks for sharing the role.\n\nI have the current offer noted as 14,000 PLN per month (take-home) on UoP. Would you be open to 600.45 USD per day (invoiced before tax, excluding VAT)?",
  )
})
