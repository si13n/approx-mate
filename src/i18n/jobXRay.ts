import type { JobAnalysisError, JobAnalysisField, JobFactStatus } from "../lib/jobAnalysis"
import type { Lang } from "../types"

interface JobXRayCopy {
  placeholder: string
  disclosure: string
  loading: string
  retry: string
  showSample: string
  hideSample: string
  sample: string
  sampleNote: string
  result: string
  gaps: string
  fields: Record<JobAnalysisField, string>
  statuses: Record<JobFactStatus, string>
  errors: Record<JobAnalysisError, string>
}

const en: JobXRayCopy = {
  placeholder: "Paste the job description",
  disclosure: "When you select Analyze, the vacancy text is sent to OpenAI for analysis.",
  loading: "Analyzing the vacancy…",
  retry: "Try again",
  showSample: "View sample analysis",
  hideSample: "Hide sample analysis",
  sample: "Example result",
  sampleNote: "This sample illustrates how Job X-Ray can look.",
  result: "Vacancy analysis",
  gaps: "Clarify with the recruiter",
  fields: {
    title: "Role", company: "Company", salary: "Compensation",
    contract: "Contract", workMode: "Work mode", location: "Location",
  },
  statuses: {
    present: "Stated", not_mentioned: "Not found", ambiguous: "Unclear", conflict: "Conflicting terms",
  },
  errors: {
    METHOD_NOT_ALLOWED: "Analysis is temporarily unavailable.",
    JOB_INPUT_INVALID: "Paste a job description to analyze.",
    JOB_INPUT_TOO_LONG: "Shorten the vacancy text to 12,000 characters or less.",
    JOB_INPUT_UNSUPPORTED: "Paste the job description instead of the link.",
    AI_UNAVAILABLE: "Analysis is temporarily unavailable. Please try again.",
    AI_TIMEOUT: "Analysis took too long. Please try again.",
    AI_RATE_LIMITED: "Too many requests. Wait a minute, then try again.",
    AI_INVALID_OUTPUT: "The vacancy could not be analyzed. Check the text and try again.",
  },
}

const pl: JobXRayCopy = {
  placeholder: "Wklej treść oferty pracy",
  disclosure: "Po wybraniu opcji analizy treść oferty zostanie przesłana do OpenAI.",
  loading: "Analizowanie oferty…",
  retry: "Spróbuj ponownie",
  showSample: "Zobacz przykładową analizę",
  hideSample: "Ukryj przykładową analizę",
  sample: "Przykładowy wynik",
  sampleNote: "Tak może wyglądać wynik analizy Job X-Ray.",
  result: "Analiza oferty",
  gaps: "Do wyjaśnienia z rekruterem",
  fields: {
    title: "Stanowisko", company: "Firma", salary: "Wynagrodzenie",
    contract: "Umowa", workMode: "Tryb pracy", location: "Lokalizacja",
  },
  statuses: {
    present: "Podano", not_mentioned: "Nie znaleziono", ambiguous: "Niejasne", conflict: "Sprzeczne warunki",
  },
  errors: {
    METHOD_NOT_ALLOWED: "Analiza jest tymczasowo niedostępna.",
    JOB_INPUT_INVALID: "Wklej treść oferty do analizy.",
    JOB_INPUT_TOO_LONG: "Skróć treść oferty do 12 000 znaków.",
    JOB_INPUT_UNSUPPORTED: "Wklej treść oferty zamiast linku.",
    AI_UNAVAILABLE: "Analiza jest tymczasowo niedostępna. Spróbuj ponownie.",
    AI_TIMEOUT: "Analiza trwała zbyt długo. Spróbuj ponownie.",
    AI_RATE_LIMITED: "Zbyt wiele zgłoszeń. Odczekaj minutę i spróbuj ponownie.",
    AI_INVALID_OUTPUT: "Nie udało się przeanalizować oferty. Sprawdź tekst i spróbuj ponownie.",
  },
}

const ua: JobXRayCopy = {
  placeholder: "Вставте текст вакансії",
  disclosure: "Після натискання кнопки аналізу текст вакансії буде надіслано до OpenAI.",
  loading: "Аналізуємо вакансію…",
  retry: "Спробувати знову",
  showSample: "Переглянути приклад аналізу",
  hideSample: "Приховати приклад аналізу",
  sample: "Приклад результату",
  sampleNote: "Так може виглядати результат аналізу Job X-Ray.",
  result: "Аналіз вакансії",
  gaps: "Уточнити у рекрутера",
  fields: {
    title: "Посада", company: "Компанія", salary: "Винагорода",
    contract: "Договір", workMode: "Формат роботи", location: "Локація",
  },
  statuses: {
    present: "Зазначено", not_mentioned: "Не знайдено", ambiguous: "Неясно", conflict: "Суперечливі умови",
  },
  errors: {
    METHOD_NOT_ALLOWED: "Аналіз тимчасово недоступний.",
    JOB_INPUT_INVALID: "Вставте текст вакансії для аналізу.",
    JOB_INPUT_TOO_LONG: "Скоротіть текст вакансії до 12 000 символів.",
    JOB_INPUT_UNSUPPORTED: "Вставте текст вакансії замість посилання.",
    AI_UNAVAILABLE: "Аналіз тимчасово недоступний. Спробуйте ще раз.",
    AI_TIMEOUT: "Аналіз тривав надто довго. Спробуйте ще раз.",
    AI_RATE_LIMITED: "Забагато запитів. Зачекайте хвилину й спробуйте ще раз.",
    AI_INVALID_OUTPUT: "Не вдалося проаналізувати вакансію. Перевірте текст і спробуйте ще раз.",
  },
}

export const jobXRayCopy: Record<Lang, JobXRayCopy> = { en, pl, ua }
