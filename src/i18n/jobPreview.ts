import type { Lang } from "../types"

interface PreviewCopy {
  role: string
  company: string
  details: string
  mode: string
  contract: string
  schedule: string
  fullTime: string
  duration: string
  english: string
  qualifications: string
  summary: string
  responsibilities: string[]
  risks: string[]
  questions: string[]
}

export const jobPreviewCopy: Record<Lang, PreviewCopy> = {
  en: {
    role: "Senior Engineering Manager",
    company: "Example company",
    details: "Offer details",
    mode: "Hybrid",
    contract: "B2B or UoP",
    schedule: "Schedule",
    fullTime: "Full-time",
    duration: "8+ years",
    english: "English",
    qualifications: "Required skills",
    summary: "Hybrid work and contract options are stated. The reporting line and on-call expectations are unclear.",
    responsibilities: ["Lead engineering strategy", "Grow the team", "Improve release reliability"],
    risks: ["Salary depends on the contract", "Reporting line unclear", "On-call expectations unspecified"],
    questions: ["Who does this role report to?", "How is the team structured?", "Is on-call expected?"],
  },
  pl: {
    role: "Starszy kierownik zespołu inżynieryjnego",
    company: "Przykładowa firma",
    details: "Szczegóły oferty",
    mode: "Hybrydowa",
    contract: "B2B lub UoP",
    schedule: "Wymiar pracy",
    fullTime: "Pełny etat",
    duration: "Co najmniej 8 lat",
    english: "Angielski",
    qualifications: "Wymagane umiejętności",
    summary: "Oferta podaje hybrydowy tryb pracy i dostępne typy umów. Warto dopytać o przełożonego i dyżury.",
    responsibilities: ["Prowadzenie strategii technicznej", "Rozwój zespołu", "Poprawa niezawodności wdrożeń"],
    risks: ["Wynagrodzenie zależy od umowy", "Brak informacji o przełożonym", "Brak informacji o dyżurach"],
    questions: ["Kto będzie przełożonym?", "Jak wygląda struktura zespołu?", "Czy stanowisko obejmuje dyżury?"],
  },
  ua: {
    role: "Старший керівник інженерної команди",
    company: "Приклад компанії",
    details: "Деталі пропозиції",
    mode: "Гібридна робота",
    contract: "B2B або UoP",
    schedule: "Зайнятість",
    fullTime: "Повна зайнятість",
    duration: "Щонайменше 8 років",
    english: "Англійська",
    qualifications: "Обов’язкові навички",
    summary: "У вакансії вказано гібридний формат і доступні типи договору. Варто уточнити, хто буде керівником і чи передбачено чергування.",
    responsibilities: ["Керувати технічною стратегією", "Розвивати команду", "Підвищувати надійність релізів"],
    risks: ["Винагорода залежить від договору", "Керівника не вказано", "Умови чергувань не вказано"],
    questions: ["Хто буде безпосереднім керівником?", "Як організована команда?", "Чи передбачено чергування?"],
  },
}
