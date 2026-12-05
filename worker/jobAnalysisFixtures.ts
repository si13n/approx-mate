import type { JobAnalysis } from "../src/lib/jobAnalysis"

const absent = { status: "not_mentioned" as const, evidence: [] }
const found = (...evidence: string[]) => ({ status: "present" as const, evidence })
const conflict = (...evidence: string[]) => ({ status: "conflict" as const, evidence })

export const jobAnalysisFixtures: { name: string; vacancy: string; expected: JobAnalysis }[] = [
  {
    name: "en salary range",
    vacancy: "Senior QA Engineer\nCompany: Example Studio\nSalary: EUR 80,000–95,000 gross per year.\nPermanent employment contract.\nRemote within Poland.",
    expected: {
      title: found("Senior QA Engineer"),
      company: found("Example Studio"),
      salary: found("EUR 80,000–95,000 gross per year"),
      contract: found("Permanent employment contract"),
      workMode: found("Remote within Poland"),
      location: found("Poland"),
    },
  },
  {
    name: "pl salary omitted",
    vacancy: "Inżynier Testów\nPracodawca: Przykład Sp. z o.o.\nUmowa o pracę.\nPraca hybrydowa w Krakowie, dwa dni w biurze.\nWymagane 3 lata doświadczenia.",
    expected: {
      title: found("Inżynier Testów"),
      company: found("Przykład Sp. z o.o."),
      salary: absent,
      contract: found("Umowa o pracę"),
      workMode: found("Praca hybrydowa w Krakowie, dwa dni w biurze"),
      location: found("Krakowie"),
    },
  },
  {
    name: "pl conflicting salary",
    vacancy: "Programista TypeScript\nFirma: Przykład Lab\nUmowa o pracę, pełny etat.\nSekcja wynagrodzeń: 14 000 PLN brutto miesięcznie.\nSekcja warunków tej samej umowy: 18 000 PLN brutto miesięcznie.\nPraca stacjonarna we Wrocławiu.",
    expected: {
      title: found("Programista TypeScript"),
      company: found("Przykład Lab"),
      salary: conflict("14 000 PLN brutto miesięcznie", "18 000 PLN brutto miesięcznie"),
      contract: found("Umowa o pracę"),
      workMode: found("Praca stacjonarna we Wrocławiu"),
      location: found("Wrocławiu"),
    },
  },
  {
    name: "en non-numeric compensation",
    vacancy: "Platform Engineer\nEmployer: Example Platform\nB2B contract.\nCompetitive compensation; details discussed during the interview.\nHybrid in Warsaw.",
    expected: {
      title: found("Platform Engineer"),
      company: found("Example Platform"),
      salary: { status: "ambiguous", evidence: ["Competitive compensation; details discussed during the interview"] },
      contract: found("B2B contract"),
      workMode: found("Hybrid in Warsaw"),
      location: found("Warsaw"),
    },
  },
]

export const richJobFixture = {
  name: "en offer with explicit hiring and work conditions",
  vacancy: [
    "Senior QA Engineer at Example Labs in Kraków.",
    "UoP contract. Salary: 16,000–20,000 PLN gross per month.",
    "Annual performance bonus of 10% of base pay.",
    "Hybrid. Two office days per week. Monday to Friday, 9:00–17:00.",
    "Required: Playwright and at least 5 years of experience.",
    "Preferred: experience with accessibility testing.",
    "Maintain end-to-end tests and triage regressions.",
    "Private medical insurance.",
    "Report to the Quality Engineering Manager.",
    "Recruiter screen and technical interview.",
    "Start in January after a three-month probation agreement.",
    "On-call rotation every sixth weekend.",
  ].join("\n"),
  expected: {
    title: found("Senior QA Engineer"),
    company: found("Example Labs"),
    salary: found("16,000–20,000 PLN gross per month"),
    contract: found("UoP contract"),
    workMode: found("Hybrid"),
    location: found("Kraków"),
    details: {
      facts: {
        salaryCurrencyPeriod: found("PLN gross per month"),
        salaryBasis: found("gross"),
        variablePay: found("Annual performance bonus of 10% of base pay"),
        seniority: found("Senior QA Engineer"),
        experience: found("at least 5 years of experience"),
        workArrangement: found("Two office days per week"),
        hours: found("Monday to Friday, 9:00–17:00"),
        team: found("Report to the Quality Engineering Manager"),
        hiring: found("Recruiter screen and technical interview"),
        start: found("Start in January after a three-month probation agreement"),
      },
      required: ["Required: Playwright and at least 5 years of experience"],
      preferred: ["Preferred: experience with accessibility testing"],
      responsibilities: ["Maintain end-to-end tests and triage regressions"],
      benefits: ["Private medical insurance"],
      risks: ["On-call rotation every sixth weekend"],
    },
  },
} satisfies { name: string; vacancy: string; expected: JobAnalysis }
