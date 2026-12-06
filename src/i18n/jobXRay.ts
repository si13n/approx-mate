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
  pasteText: string
  original: string
  offer: {
    heading: string
    instructions: string
    quotedAmounts: string
    amount: string
    amountKind: string
    select: string
    gross: string
    invoice: string
    net: string
    calculator: string
    compare: (slot: "A" | "B") => string
    compareNote: string
    netOnly: string
    hourlyBasis: (hours: number) => string
    handoffFailed: string
    importedContract: string
  }
  fields: Record<JobAnalysisField, string>
  statuses: Record<JobFactStatus, string>
  errors: Record<JobAnalysisError, string>
}

const en: JobXRayCopy = {
  placeholder: "Paste a job link or description",
  disclosure: "When you select Analyze, we send the vacancy text to OpenAI. If you enter a link, we read the public page first.",
  loading: "Analyzing the vacancy…",
  retry: "Try again",
  showSample: "View sample analysis",
  hideSample: "Hide sample analysis",
  sample: "Example result",
  sampleNote: "This sample illustrates how Job X-Ray can look.",
  result: "Vacancy analysis",
  gaps: "Clarify with the recruiter",
  pasteText: "Use vacancy text instead",
  original: "View original offer",
  offer: {
    heading: "Confirm compensation",
    instructions: "Confirm the terms for a Polish tax estimate. Choose a quoted amount or enter the amount you want to check.",
    quotedAmounts: "Quoted amounts",
    amount: "Amount",
    amountKind: "Amount type",
    select: "Choose",
    gross: "Gross salary",
    invoice: "Invoice before tax, excluding VAT",
    net: "Take-home pay",
    calculator: "Open Calculator",
    compare: (slot) => `Use as Offer ${slot}`,
    compareNote: "In Compare, the selected slot is replaced and the other offer is kept.",
    netOnly: "Use Calculator for take-home amounts. Compare needs gross salary or an invoice amount excluding VAT.",
    hourlyBasis: (hours) => `Hourly estimates use ${hours} hours per month.`,
    handoffFailed: "Allow session storage in your browser to transfer the offer.",
    importedContract: "Contract confirmed in Job X-Ray",
  },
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
    JOB_INPUT_UNSUPPORTED: "This link is not supported. Paste the job description instead.",
    JOB_SOURCE_UNREADABLE: "We couldn’t read this page. Paste the job description instead.",
    JOB_SOURCE_RESTRICTED: "The job site limits automatic access. Open the original offer and paste its text.",
    JOB_SOURCE_MISSING: "The job site no longer has this page. Paste the description if you have a copy.",
    JOB_SOURCE_TEMPORARY: "The job site is temporarily unavailable. Try again or paste the job description.",
    AI_UNAVAILABLE: "Analysis is temporarily unavailable. Please try again.",
    AI_TIMEOUT: "Analysis took too long. Please try again.",
    AI_RATE_LIMITED: "Too many requests. Wait a minute, then try again.",
    AI_INVALID_OUTPUT: "The vacancy could not be analyzed. Check the text and try again.",
  },
}

const pl: JobXRayCopy = {
  placeholder: "Wklej link lub treść oferty pracy",
  disclosure: "Po kliknięciu Analizuj wysyłamy treść oferty do OpenAI. Przy podaniu linku najpierw odczytujemy publiczną stronę.",
  loading: "Analizowanie oferty…",
  retry: "Spróbuj ponownie",
  showSample: "Zobacz przykładową analizę",
  hideSample: "Ukryj przykładową analizę",
  sample: "Przykładowy wynik",
  sampleNote: "Tak może wyglądać wynik analizy Job X-Ray.",
  result: "Analiza oferty",
  gaps: "Do wyjaśnienia z rekruterem",
  pasteText: "Użyj treści oferty",
  original: "Zobacz oryginalną ofertę",
  offer: {
    heading: "Potwierdź wynagrodzenie",
    instructions: "Potwierdź dane do szacunku według polskich przepisów. Wybierz kwotę z oferty lub wpisz kwotę do sprawdzenia.",
    quotedAmounts: "Kwoty z oferty",
    amount: "Kwota",
    amountKind: "Typ kwoty",
    select: "Wybierz",
    gross: "Wynagrodzenie brutto",
    invoice: "Kwota faktury bez VAT, przed podatkiem",
    net: "Kwota na rękę",
    calculator: "Otwórz kalkulator",
    compare: (slot) => `Użyj jako ofertę ${slot}`,
    compareNote: "Wybrana oferta w porównaniu zostanie zastąpiona. Druga oferta zostanie zachowana.",
    netOnly: "Kwotę na rękę sprawdzisz w kalkulatorze. Porównanie wymaga kwoty brutto lub kwoty faktury bez VAT.",
    hourlyBasis: (hours) => `Szacunek godzinowy zakłada ${hours} godzin miesięcznie.`,
    handoffFailed: "Zezwól przeglądarce na przechowywanie danych sesji, aby przenieść ofertę.",
    importedContract: "Umowa potwierdzona w Job X-Ray",
  },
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
    JOB_INPUT_UNSUPPORTED: "Ten link nie jest obsługiwany. Wklej treść oferty.",
    JOB_SOURCE_UNREADABLE: "Nie udało się odczytać strony. Wklej treść oferty.",
    JOB_SOURCE_RESTRICTED: "Serwis ogranicza automatyczny dostęp. Otwórz ogłoszenie i wklej jego treść.",
    JOB_SOURCE_MISSING: "Strona ogłoszenia jest niedostępna. Jeśli masz kopię, wklej jej treść.",
    JOB_SOURCE_TEMPORARY: "Serwis jest chwilowo niedostępny. Spróbuj ponownie lub wklej treść ogłoszenia.",
    AI_UNAVAILABLE: "Analiza jest tymczasowo niedostępna. Spróbuj ponownie.",
    AI_TIMEOUT: "Analiza trwała zbyt długo. Spróbuj ponownie.",
    AI_RATE_LIMITED: "Zbyt wiele zgłoszeń. Odczekaj minutę i spróbuj ponownie.",
    AI_INVALID_OUTPUT: "Nie udało się przeanalizować oferty. Sprawdź tekst i spróbuj ponownie.",
  },
}

const ua: JobXRayCopy = {
  placeholder: "Вставте посилання або текст вакансії",
  disclosure: "Після натискання кнопки аналізу ми надсилаємо текст вакансії до OpenAI. Якщо ви ввели посилання, спершу зчитуємо публічну сторінку.",
  loading: "Аналізуємо вакансію…",
  retry: "Спробувати знову",
  showSample: "Переглянути приклад аналізу",
  hideSample: "Приховати приклад аналізу",
  sample: "Приклад результату",
  sampleNote: "Так може виглядати результат аналізу Job X-Ray.",
  result: "Аналіз вакансії",
  gaps: "Уточнити у рекрутера",
  pasteText: "Використати текст вакансії",
  original: "Переглянути оригінал вакансії",
  offer: {
    heading: "Підтвердити винагороду",
    instructions: "Підтвердьте умови для оцінки за польськими податковими правилами. Виберіть суму з вакансії або введіть суму для перевірки.",
    quotedAmounts: "Суми з вакансії",
    amount: "Сума",
    amountKind: "Тип суми",
    select: "Виберіть",
    gross: "Зарплата брутто",
    invoice: "Сума рахунку без ПДВ, до сплати податків",
    net: "Сума на руки",
    calculator: "Відкрити калькулятор",
    compare: (slot) => `Використати як пропозицію ${slot}`,
    compareNote: "Вибрану пропозицію в порівнянні буде замінено. Друга пропозиція збережеться.",
    netOnly: "Суму на руки можна перевірити в калькуляторі. Для порівняння потрібна сума брутто або сума рахунку без ПДВ.",
    hourlyBasis: (hours) => `Розрахунок погодинної ставки враховує ${hours} годин на місяць.`,
    handoffFailed: "Дозвольте браузеру зберігати дані сеансу, щоб перенести пропозицію.",
    importedContract: "Договір підтверджено в Job X-Ray",
  },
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
    JOB_INPUT_UNSUPPORTED: "Це посилання не підтримується. Вставте текст вакансії.",
    JOB_SOURCE_UNREADABLE: "Не вдалося прочитати сторінку. Вставте текст вакансії.",
    JOB_SOURCE_RESTRICTED: "Сайт обмежує автоматичний доступ. Відкрийте вакансію та вставте її текст.",
    JOB_SOURCE_MISSING: "Сторінка вакансії більше недоступна. Вставте текст, якщо маєте копію.",
    JOB_SOURCE_TEMPORARY: "Сайт вакансії тимчасово недоступний. Спробуйте знову або вставте текст вакансії.",
    AI_UNAVAILABLE: "Аналіз тимчасово недоступний. Спробуйте ще раз.",
    AI_TIMEOUT: "Аналіз тривав надто довго. Спробуйте ще раз.",
    AI_RATE_LIMITED: "Забагато запитів. Зачекайте хвилину й спробуйте ще раз.",
    AI_INVALID_OUTPUT: "Не вдалося проаналізувати вакансію. Перевірте текст і спробуйте ще раз.",
  },
}

export const jobXRayCopy: Record<Lang, JobXRayCopy> = { en, pl, ua }
