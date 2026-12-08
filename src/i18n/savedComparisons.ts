import type { Lang } from "../types"

const en = {
  title: "Saved comparisons",
  local: "Saved in this browser. Estimates use your current tax profile and exchange rates.",
  empty: "No saved comparisons yet.",
  incomplete: "Enter two valid offers to save this comparison.",
  saveComparison: "Save comparison",
  cancel: "Cancel",
  open: "Open",
  remove: "Delete",
  confirmRemoval: "Delete comparison?",
  removalMessage: (name: string) => `“${name}” will be removed from this browser.`,
  actionFor: (action: string, name: string, date: string) => `${action}: ${name}, ${date}`,
  saved: "Comparison saved.",
  opened: "Comparison opened.",
  removed: "Comparison deleted.",
  unavailable: "Saved comparisons are unavailable in this browser.",
  saveFailed: "Couldn’t save this comparison. Check your browser storage and try again.",
  deleteFailed: "Couldn’t delete this comparison. Try again.",
}

const pl: typeof en = {
  title: "Zapisane porównania",
  local: "Zapis w tej przeglądarce. Szacunki uwzględniają bieżący profil podatkowy i kursy walut.",
  empty: "Nie masz jeszcze zapisanych porównań.",
  incomplete: "Uzupełnij poprawnie obie oferty, aby zapisać porównanie.",
  saveComparison: "Zapisz porównanie",
  cancel: "Anuluj",
  open: "Otwórz",
  remove: "Usuń",
  confirmRemoval: "Usunąć porównanie?",
  removalMessage: (name) => `Porównanie „${name}” zniknie z tej przeglądarki.`,
  actionFor: (action, name, date) => `${action}: ${name}, ${date}`,
  saved: "Porównanie zapisane.",
  opened: "Porównanie otwarte.",
  removed: "Porównanie usunięte.",
  unavailable: "Zapisane porównania są niedostępne w tej przeglądarce.",
  saveFailed: "Nie udało się zapisać porównania. Sprawdź ustawienia pamięci przeglądarki i spróbuj ponownie.",
  deleteFailed: "Nie udało się usunąć porównania. Spróbuj ponownie.",
}

const ua: typeof en = {
  title: "Збережені порівняння",
  local: "Зберігаються в цьому браузері. Розрахунки враховують поточний податковий профіль і курси валют.",
  empty: "Збережених порівнянь ще немає.",
  incomplete: "Введіть коректні дані обох пропозицій, щоб зберегти порівняння.",
  saveComparison: "Зберегти порівняння",
  cancel: "Скасувати",
  open: "Відкрити",
  remove: "Видалити",
  confirmRemoval: "Видалити порівняння?",
  removalMessage: (name) => `Порівняння «${name}» буде видалено із цього браузера.`,
  actionFor: (action, name, date) => `${action}: ${name}, ${date}`,
  saved: "Порівняння збережено.",
  opened: "Порівняння відкрито.",
  removed: "Порівняння видалено.",
  unavailable: "Збережені порівняння недоступні в цьому браузері.",
  saveFailed: "Не вдалося зберегти порівняння. Перевірте налаштування сховища браузера й спробуйте ще раз.",
  deleteFailed: "Не вдалося видалити порівняння. Спробуйте ще раз.",
}

export const savedComparisonsCopy: Record<Lang, typeof en> = { en, pl, ua }
