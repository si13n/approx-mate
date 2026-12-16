import type { JobDetailField, JobDetailList } from "../lib/jobAnalysis"
import type { JobClarificationField } from "../lib/jobClarifications"
import type { scoreCategories, scoreLabel } from "../lib/offerScore"
import type { Lang } from "../types"

type ContextField = Exclude<JobDetailField, "salaryCurrencyPeriod" | "salaryBasis">
type ScoreCategory = typeof scoreCategories[number]
interface JobResultCopy {
  score: string
  scoreHelp: string
  breakdown: string
  biggestGap: (category: string) => string
  categories: Record<ScoreCategory, string>
  labels: Record<ReturnType<typeof scoreLabel>, string>
  summary: string
  stated: string
  toClarify: string
  payDetails: string
  context: string
  fields: Record<ContextField, string>
  lists: Record<JobDetailList, string>
  qualifications: string
  contradictions: string
  questionsTitle: string
  questions: Record<JobClarificationField, string>
}

export const jobResultCopy: Record<Lang, JobResultCopy> = {
  en: {
    score: "Offer Score",
    scoreHelp: "Measures how clear, complete and consistent the vacancy is.",
    breakdown: "Score breakdown",
    biggestGap: (category) => `Most points were lost in ${category.toLowerCase()}.`,
    categories: { compensation: "Compensation and contract", role: "Role and requirements", conditions: "Working conditions", transparency: "Employer and hiring process", consistency: "Consistency" },
    labels: { veryClear: "Very clear", clear: "Clear", partial: "Partial", limited: "Limited", veryLimited: "Very limited" },
    summary: "At a glance",
    stated: "Clearly stated",
    toClarify: "To clarify",
    payDetails: "Pay details",
    context: "Role and employment details",
    fields: { variablePay: "Bonus or equity", seniority: "Seniority", experience: "Experience", workArrangement: "Office or remote arrangements", hours: "Hours and schedule", team: "Team and reporting", hiring: "Hiring process", start: "Start or probation" },
    lists: { required: "Required", preferred: "Nice to have", responsibilities: "Responsibilities", benefits: "Benefits", risks: "Conditions to review" },
    qualifications: "Skills and qualifications",
    contradictions: "Conflicting terms",
    questionsTitle: "Questions for the recruiter",
    questions: {
      salary: "What is the pay range, currency and period, and is it gross, net or invoiced?",
      contract: "What type of contract does this offer use?",
      workMode: "Is this role remote, hybrid or on-site?",
      location: "Where is the role based?",
      workArrangement: "What office attendance or remote location limits apply?",
      hours: "What working hours or shifts should I expect?",
      hiring: "Which stages are included in the hiring process?",
    },
  },
  pl: {
    score: "Ocena oferty",
    scoreHelp: "Sprawdza jasność, kompletność i spójność ogłoszenia.",
    breakdown: "Składowe oceny",
    biggestGap: (category) => `Najwięcej punktów zabrakło w kategorii „${category}”.`,
    categories: { compensation: "Wynagrodzenie i umowa", role: "Rola i wymagania", conditions: "Warunki pracy", transparency: "Pracodawca i rekrutacja", consistency: "Spójność" },
    labels: { veryClear: "Bardzo jasna", clear: "Jasna", partial: "Częściowa", limited: "Ograniczona", veryLimited: "Bardzo ograniczona" },
    summary: "W skrócie",
    stated: "Jasno określono",
    toClarify: "Do wyjaśnienia",
    payDetails: "Szczegóły wynagrodzenia",
    context: "Szczegóły stanowiska i zatrudnienia",
    fields: { variablePay: "Premia lub udziały", seniority: "Poziom stanowiska", experience: "Doświadczenie", workArrangement: "Zasady pracy zdalnej lub biurowej", hours: "Godziny i grafik", team: "Zespół i przełożony", hiring: "Proces rekrutacji", start: "Rozpoczęcie pracy lub okres próbny" },
    lists: { required: "Wymagane", preferred: "Mile widziane", responsibilities: "Obowiązki", benefits: "Benefity", risks: "Warunki do sprawdzenia" },
    qualifications: "Umiejętności i kwalifikacje",
    contradictions: "Sprzeczne warunki",
    questionsTitle: "Pytania do rekrutera",
    questions: {
      salary: "Jakie są widełki, waluta, okres rozliczenia i rodzaj podanej kwoty?",
      contract: "Jaki rodzaj umowy przewiduje oferta?",
      workMode: "Czy praca jest zdalna, hybrydowa czy stacjonarna?",
      location: "Gdzie znajduje się miejsce pracy?",
      workArrangement: "Jakie obowiązują zasady obecności w biurze lub ograniczenia lokalizacji?",
      hours: "Jakie są godziny pracy lub zmiany?",
      hiring: "Jakie są etapy rekrutacji?",
    },
  },
  ua: {
    score: "Оцінка пропозиції",
    scoreHelp: "Вимірює ясність, повноту й узгодженість вакансії.",
    breakdown: "Складові оцінки",
    biggestGap: (category) => `Найбільше балів бракує в категорії «${category}».`,
    categories: { compensation: "Оплата й договір", role: "Роль і вимоги", conditions: "Умови роботи", transparency: "Роботодавець і найм", consistency: "Узгодженість" },
    labels: { veryClear: "Дуже ясна", clear: "Ясна", partial: "Часткова", limited: "Обмежена", veryLimited: "Дуже обмежена" },
    summary: "Коротко про вакансію",
    stated: "Чітко зазначено",
    toClarify: "Потребує уточнення",
    payDetails: "Деталі оплати",
    context: "Деталі ролі та працевлаштування",
    fields: { variablePay: "Бонуси або частка", seniority: "Рівень посади", experience: "Досвід", workArrangement: "Офіс чи віддалена робота", hours: "Години й графік", team: "Команда й керівник", hiring: "Процес найму", start: "Початок роботи або випробувальний термін" },
    lists: { required: "Обов’язкові", preferred: "Бажані", responsibilities: "Обов’язки", benefits: "Переваги", risks: "Умови для перевірки" },
    qualifications: "Навички й кваліфікації",
    contradictions: "Суперечливі умови",
    questionsTitle: "Запитання рекрутеру",
    questions: {
      salary: "Який діапазон оплати, валюта, період і тип суми?",
      contract: "Який тип договору передбачає пропозиція?",
      workMode: "Робота віддалена, гібридна чи в офісі?",
      location: "Де розташоване робоче місце?",
      workArrangement: "Які вимоги до відвідування офісу або місця віддаленої роботи?",
      hours: "Який графік або робочі зміни?",
      hiring: "Які етапи процесу найму?",
    },
  },
}
