import type { JobFactStatus } from "../lib/jobAnalysis"
import type { Lang } from "../types"

interface ShareCardCopy {
  open: string
  title: string
  privacy: string
  loading: string
  error: string
  retry: string
  download: string
  statuses: Record<JobFactStatus, string>
}

export const jobShareCardCopy: Record<Lang, ShareCardCopy> = {
  en: {
    open: "Create share card",
    title: "Job X-Ray share card",
    privacy: "The image omits the company, salary, original link and quotes.",
    loading: "Preparing the image…",
    error: "The image could not be created.",
    retry: "Try again",
    download: "Download PNG",
    statuses: {
      present: "Stated",
      not_mentioned: "Not stated",
      ambiguous: "Needs clarification",
      conflict: "Conflicting information",
    },
  },
  pl: {
    open: "Utwórz grafikę do udostępnienia",
    title: "Grafika z wynikiem Job X-Ray",
    privacy: "Grafika pomija nazwę firmy, wynagrodzenie, link do ogłoszenia i cytaty.",
    loading: "Przygotowywanie grafiki…",
    error: "Nie udało się utworzyć grafiki.",
    retry: "Spróbuj ponownie",
    download: "Pobierz PNG",
    statuses: {
      present: "Podano",
      not_mentioned: "Brak informacji",
      ambiguous: "Wymaga doprecyzowania",
      conflict: "Sprzeczne informacje",
    },
  },
  ua: {
    open: "Створити картку для поширення",
    title: "Картка з результатом Job X-Ray",
    privacy: "На картці немає назви компанії, зарплати, посилання на вакансію й цитат.",
    loading: "Готуємо зображення…",
    error: "Не вдалося створити зображення.",
    retry: "Спробувати ще раз",
    download: "Завантажити PNG",
    statuses: {
      present: "Вказано",
      not_mentioned: "Не вказано",
      ambiguous: "Потребує уточнення",
      conflict: "Суперечлива інформація",
    },
  },
}
