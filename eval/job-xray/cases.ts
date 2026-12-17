import type { JobFactStatus } from "../../src/lib/jobAnalysis"

export interface FactExpectation {
  status: JobFactStatus
  match?: RegExp
}

export interface SalaryExpectation extends FactExpectation {
  amounts?: number[]
  currency?: RegExp
  period?: RegExp
  basis?: RegExp
}

export interface EvalCase {
  id: string
  language: "en" | "pl"
  sector: "tech" | "non-tech"
  input: { kind: "text"; value: string } | { kind: "url"; value: string; expectRestriction?: boolean }
  expected: {
    salary?: SalaryExpectation
    contract?: FactExpectation
    location?: FactExpectation
    workMode?: FactExpectation
    seniority?: FactExpectation
    experience?: FactExpectation
    required?: RegExp[]
    preferred?: RegExp[]
    benefits?: RegExp[]
    risks?: RegExp[]
    conflicts?: ("salary" | "contract" | "location" | "workMode")[]
  }
}

const pln = /\bPLN\b|zł/i
const eur = /\bEUR\b|€/
const usd = /\bUSD\b|\$/
const monthly = /per month|monthly|miesi[eę]cz|\bmies\b/i
const hourly = /per hour|hourly|godzin|\/\s*h\b/i
const yearly = /per year|yearly|rocznie/i
const daily = /per day|daily|dziennie|\/\s*dzie[nń]/i
const gross = /gross|brutto/i
const invoice = /excl(?:uding)?\.?\s*VAT|net(?:to)?\s*\+\s*VAT|bez VAT/i

const stated = (match: RegExp): FactExpectation => ({ status: "present", match })
const missing = { status: "not_mentioned" } as const
const b2b = stated(/\bB2B\b/i)
const uop = stated(/\bUoP\b|employment contract|umow[ayę] o pracę/i)
const remote = stated(/remote|zdaln/i)
const hybrid = stated(/hybrid|hybryd/i)
const onsite = stated(/on[ -]?site|stacjonarn/i)
const krakow = stated(/Krak[oó]w/i)

export const cases: readonly EvalCase[] = [
  {
    id: "en-tech-hybrid",
    language: "en", sector: "tech",
    input: {
      kind: "text",
      value: "Senior QA Engineer at Example Labs in Kraków. UoP employment contract. Salary: 16,000–20,000 PLN gross per month. Hybrid, two days in the office. Required: Playwright and 5 years of QA experience. Preferred: accessibility testing. Maintain end-to-end tests. Private medical insurance. On-call every sixth weekend.",
    },
    expected: {
      salary: { status: "present", amounts: [16_000, 20_000], currency: pln, period: monthly, basis: gross },
      contract: uop, location: krakow, workMode: hybrid, seniority: stated(/senior/i), experience: stated(/5 years/i),
      required: [/Playwright/i, /5 years/i], preferred: [/accessibility/i], benefits: [/private medical/i],
      risks: [/on-call/i], conflicts: [],
    },
  },
  {
    id: "en-nontech-day-rate",
    language: "en", sector: "non-tech",
    input: {
      kind: "text",
      value: "Museum Exhibit Photographer at Sample Gallery, Gdańsk. On-site. B2B contract: EUR 450 per day, excluding VAT. Required: studio lighting and a portfolio. Preferred: photo archiving. Travel expenses reimbursed. Photograph exhibition pieces.",
    },
    expected: {
      salary: { status: "present", amounts: [450], currency: eur, period: daily, basis: invoice },
      contract: b2b, location: stated(/Gdańsk/i), workMode: onsite, seniority: missing, experience: missing,
      required: [/studio lighting/i, /portfolio/i], preferred: [/photo archiving/i], benefits: [/travel expenses reimbursed/i],
      conflicts: [],
    },
  },
  {
    id: "en-nontech-salary-omitted",
    language: "en", sector: "non-tech",
    input: {
      kind: "text",
      value: "Payroll Assistant at Sample Services in Poznań. On-site and part-time, employment contract. Required: Excel. Answer payroll queries. Paid training.",
    },
    expected: {
      salary: missing, contract: uop, location: stated(/Poznań/i), workMode: onsite,
      seniority: missing, experience: missing, required: [/Excel/i], preferred: [], benefits: [/paid training/i], conflicts: [],
    },
  },
  {
    id: "en-tech-conflicting-annual-pay",
    language: "en", sector: "tech",
    input: {
      kind: "text",
      value: "Staff Backend Engineer at Sample Cloud in Warsaw. Remote within Poland, UoP contract. Pay section: USD 90,000 gross per year. Contract section for the same role: USD 110,000 gross per year. Both entries describe base salary. Required: Go. Preferred: PostgreSQL.",
    },
    expected: {
      salary: { status: "conflict", amounts: [90_000, 110_000], currency: usd, period: yearly, basis: gross },
      contract: uop, location: stated(/Warsaw/i), workMode: remote, seniority: stated(/staff/i), experience: missing,
      required: [/\bGo\b/], preferred: [/PostgreSQL/i], benefits: [], conflicts: ["salary"],
    },
  },
  {
    id: "pl-tech-hourly-invoice",
    language: "pl", sector: "tech",
    input: {
      kind: "text",
      value: "Starsza inżynierka platformy w Fikcyjnej Chmurze, Wrocław. Praca zdalna z Polski. Kontrakt B2B, 140–180 PLN netto + VAT za godzinę. Wymagane: Kubernetes i 4 lata doświadczenia. Mile widziane: Terraform. Benefit: budżet szkoleniowy.",
    },
    expected: {
      salary: { status: "present", amounts: [140, 180], currency: pln, period: hourly, basis: invoice },
      contract: b2b, location: stated(/Wrocław/i), workMode: remote, seniority: stated(/starsz/i), experience: stated(/4 lata/i),
      required: [/Kubernetes/i, /4 lata/i], preferred: [/Terraform/i], benefits: [/budżet szkoleniowy/i], conflicts: [],
    },
  },
  {
    id: "pl-nontech-monthly-gross",
    language: "pl", sector: "non-tech",
    input: {
      kind: "text",
      value: "Koordynator recepcji w Przykładowym Muzeum, Łódź. Praca stacjonarna. Umowa o pracę, 7 200 zł brutto miesięcznie. Wymagane: angielski B2. Mile widziane: obsługa rezerwacji. Benefity: karta sportowa. Obsługa gości.",
    },
    expected: {
      salary: { status: "present", amounts: [7200], currency: pln, period: monthly, basis: gross },
      contract: uop, location: stated(/Łódź/i), workMode: onsite, seniority: missing, experience: missing,
      required: [/angielski B2/i], preferred: [/rezerwacji/i], benefits: [/karta sportowa/i], conflicts: [],
    },
  },
  {
    id: "pl-tech-ambiguous-pay",
    language: "pl", sector: "tech",
    input: {
      kind: "text",
      value: "Tester manualny w Przykład QA, Katowice. Praca hybrydowa, umowa o pracę. Oferujemy atrakcyjne wynagrodzenie. Wymagane: SQL. Testowanie aplikacji mobilnej. Prywatna opieka medyczna.",
    },
    expected: {
      salary: { status: "ambiguous", match: /atrakcyjne wynagrodzenie/i }, contract: uop,
      location: stated(/Katowice/i), workMode: hybrid, seniority: missing, experience: missing,
      required: [/\bSQL\b/], preferred: [], benefits: [/prywatna opieka medyczna/i], conflicts: [],
    },
  },
  {
    id: "pl-nontech-conflicting-location-mode",
    language: "pl", sector: "non-tech",
    input: {
      kind: "text",
      value: "Redaktor katalogu w Fikcyjnym Wydawnictwie, Warszawa. Oferta B2B. Wynagrodzenie 9 500 PLN netto + VAT za miesiąc. Nagłówek mówi: praca całkowicie zdalna. Warunki tej samej oferty mówią: praca wyłącznie stacjonarna, pięć dni w biurze w Warszawie. Wymagane: korekta językowa.",
    },
    expected: {
      salary: { status: "present", amounts: [9500], currency: pln, period: /za miesiąc/i, basis: invoice },
      contract: b2b, location: stated(/Warszaw/i), workMode: { status: "conflict" },
      seniority: missing, experience: missing, required: [/korekta językowa/i], preferred: [], benefits: [], conflicts: ["workMode"],
    },
  },
  {
    id: "en-lever",
    language: "en", sector: "tech",
    input: { kind: "url", value: "https://jobs.lever.co/lingarogroup/01d53e41-04b7-41fd-8706-54b3e8be4491" },
    expected: { location: stated(/Poland/i), workMode: remote },
  },
  {
    id: "pl-greenhouse-warehouse",
    language: "pl", sector: "non-tech",
    input: { kind: "url", value: "https://job-boards.greenhouse.io/maxcessinternational/jobs/5491859008" },
    expected: {
      contract: uop,
      location: stated(/Fałkowo/i),
      salary: { status: "ambiguous", match: /wynagrodzenie zasadnicze/i },
    },
  },
  {
    id: "pl-pracuj",
    language: "pl", sector: "tech",
    input: { kind: "url", expectRestriction: true, value: "https://www.pracuj.pl/praca/tester-manualny-testerka-manualna-krakow,oferta,1005247792" },
    expected: {
      salary: { status: "present", amounts: [6500, 8500], currency: pln, period: monthly, basis: gross },
      contract: uop, location: krakow, workMode: hybrid, seniority: stated(/specjalist|mid|regular/i),
    },
  },
]
