import type { Lang } from "../types"

export const localeByLanguage: Record<Lang, string> = { en: "en-US", pl: "pl-PL", ua: "uk-UA" }
export const htmlLanguage: Record<Lang, string> = { en: "en", pl: "pl", ua: "uk" }

type Feature = "calculator" | "job-xray" | "compare"

interface SiteCopy {
  title: string
  nav: Record<Feature | "how-it-works" | "about", string>
  openNavigation: string
  closeNavigation: string
  home: {
    headline: string
    intro: string
    preview: string
    slider: string
    takeHome: string
    country: string
    action: string
    editorial: [string[], string[]]
  }
  recommended: {
    heading: string
    features: Record<Feature, { description: string; action: string }>
  }
}

export const siteCopy: Record<Lang, SiteCopy> = {
  en: {
    title: "ApproxMate — Polish salary calculator and offer comparison",
    nav: { calculator: "Calculator", "job-xray": "Job X-RAY", compare: "Compare", "how-it-works": "How it works", about: "About" },
    openNavigation: "Open navigation",
    closeNavigation: "Close navigation",
    home: {
      headline: "Know what the offer is really worth.",
      intro: "Enter your offer and instantly see what you'll really take home in Poland.",
      preview: "Salary calculator preview",
      slider: "Monthly gross salary in PLN",
      takeHome: "You keep",
      country: "Poland",
      action: "Calculate in detail",
      editorial: [["Numbers", "for a", "brighter", "tomorrow"], ["Better", "jobs", "brighter", "futures"]],
    },
    recommended: {
      heading: "Recommended next",
      features: {
        "job-xray": { description: "Review compensation, contract and work setup from a vacancy description.", action: "Open Job X-Ray" },
        compare: { description: "Compare two offers by annual take-home, contract, and time off.", action: "Compare offers" },
        calculator: { description: "Estimate take-home pay for B2B or employment.", action: "Open calculator" },
      },
    },
  },
  pl: {
    title: "ApproxMate — kalkulator wynagrodzeń i porównanie ofert w Polsce",
    nav: { calculator: "Kalkulator", "job-xray": "Job X-Ray", compare: "Porównaj", "how-it-works": "Jak to działa", about: "O projekcie" },
    openNavigation: "Otwórz menu",
    closeNavigation: "Zamknij menu",
    home: {
      headline: "Sprawdź, ile naprawdę warta jest oferta.",
      intro: "Podaj kwotę z oferty i od razu sprawdź, ile otrzymasz na rękę w Polsce.",
      preview: "Podgląd kalkulatora wynagrodzeń",
      slider: "Miesięczne wynagrodzenie brutto w PLN",
      takeHome: "Na rękę",
      country: "Polska",
      action: "Zobacz szczegółowe obliczenia",
      editorial: [["Liczby", "dla", "lepszego", "jutra"], ["Lepsza", "praca", "lepsza", "przyszłość"]],
    },
    recommended: {
      heading: "Sprawdź też",
      features: {
        "job-xray": { description: "Sprawdź wynagrodzenie, typ umowy i tryb pracy na podstawie ogłoszenia.", action: "Otwórz Job X-Ray" },
        compare: { description: "Porównaj dwie oferty pod względem rocznej kwoty na rękę, umowy i dni wolnych.", action: "Porównaj oferty" },
        calculator: { description: "Oszacuj kwotę na rękę dla B2B lub umowy o pracę.", action: "Otwórz kalkulator" },
      },
    },
  },
  ua: {
    title: "ApproxMate — калькулятор зарплати й порівняння пропозицій у Польщі",
    nav: { calculator: "Калькулятор", "job-xray": "Job X-Ray", compare: "Порівняти", "how-it-works": "Як це працює", about: "Про проєкт" },
    openNavigation: "Відкрити меню",
    closeNavigation: "Закрити меню",
    home: {
      headline: "Дізнайтеся, скільки насправді варта пропозиція.",
      intro: "Введіть суму з пропозиції та дізнайтеся, скільки отримаєте на руки в Польщі.",
      preview: "Попередній розрахунок зарплати",
      slider: "Місячна зарплата брутто в PLN",
      takeHome: "На руки",
      country: "Польща",
      action: "Детальний розрахунок",
      editorial: [["Цифри", "для", "кращого", "завтра"], ["Краща", "робота", "краще", "майбутнє"]],
    },
    recommended: {
      heading: "Спробуйте також",
      features: {
        "job-xray": { description: "Перегляньте оплату, договір і формат роботи з тексту вакансії.", action: "Відкрити Job X-Ray" },
        compare: { description: "Порівняйте річну суму на руки, тип договору й вихідні у двох пропозиціях.", action: "Порівняти пропозиції" },
        calculator: { description: "Оцініть суму на руки для B2B або трудового договору.", action: "Відкрити калькулятор" },
      },
    },
  },
}
