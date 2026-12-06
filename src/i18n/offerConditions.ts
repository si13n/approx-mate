import type { OfferConditions } from "../lib/offerConditions"
import type { Lang } from "../types"

interface ConditionsCopy {
  title: string
  fields: Record<keyof OfferConditions, string>
  unknown: string
  edit: (offer: string) => string
  save: string
  cancel: string
  preference: string
  undecided: string
}

export const conditionsCopy: Record<Lang, ConditionsCopy> = {
  en: {
    title: "Working conditions",
    fields: { workMode: "Work mode", office: "Office attendance", bonus: "Bonus or equity", benefits: "Benefits" },
    unknown: "Not specified",
    edit: (offer) => `Edit conditions · ${offer}`,
    save: "Save conditions",
    cancel: "Cancel",
    preference: "Your preference",
    undecided: "Undecided",
  },
  pl: {
    title: "Warunki pracy",
    fields: { workMode: "Tryb pracy", office: "Obecność w biurze", bonus: "Premia lub udziały", benefits: "Benefity" },
    unknown: "Nie podano",
    edit: (offer) => `Edytuj warunki · ${offer}`,
    save: "Zapisz warunki",
    cancel: "Anuluj",
    preference: "Twój wybór",
    undecided: "Bez decyzji",
  },
  ua: {
    title: "Умови роботи",
    fields: { workMode: "Формат роботи", office: "Відвідування офісу", bonus: "Бонус або частка", benefits: "Пільги" },
    unknown: "Не вказано",
    edit: (offer) => `Редагувати умови · ${offer}`,
    save: "Зберегти умови",
    cancel: "Скасувати",
    preference: "Ваш вибір",
    undecided: "Ще не визначено",
  },
}
