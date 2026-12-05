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
