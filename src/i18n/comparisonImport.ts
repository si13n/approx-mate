import type { Lang } from "../types"

const en = {
  title: "Import JSON",
  description: "Choose a JSON export from ApproxMate. The file stays in this browser.",
  file: "Comparison file",
  choose: "Choose file",
  reading: "Reading file…",
  ready: "Ready to add",
  skipped: "Duplicate entries",
  noNew: "This file has no new comparisons.",
  confirm: "Import comparisons",
  invalidFile: "Choose a valid ApproxMate comparison file. Check that every entry contains two valid offers.",
  unsupportedVersion: "This comparison file uses an unsupported version.",
  fileTooLarge: "Choose a comparison file no larger than 10 MB.",
  readFailed: "Couldn’t read this file. Choose it again.",
  writeFailed: "Couldn’t finish importing. Free up browser storage and retry. Any comparisons already added will be skipped.",
  imported: (count: number) => `Comparisons imported: ${count}.`,
}

const pl: typeof en = {
  title: "Importuj JSON",
  description: "Wybierz plik JSON wyeksportowany z ApproxMate. Plik pozostaje w tej przeglądarce.",
  file: "Plik z porównaniami",
  choose: "Wybierz plik",
  reading: "Odczytywanie pliku…",
  ready: "Do dodania",
  skipped: "Duplikaty",
  noNew: "W pliku nie ma nowych porównań.",
  confirm: "Importuj porównania",
  invalidFile: "Wybierz poprawny plik porównań ApproxMate. Sprawdź, czy każdy wpis zawiera dwie poprawne oferty.",
  unsupportedVersion: "Ten plik porównań używa nieobsługiwanej wersji formatu.",
  fileTooLarge: "Wybierz plik porównań o rozmiarze do 10 MB.",
  readFailed: "Nie udało się odczytać pliku. Wybierz go ponownie.",
  writeFailed: "Nie udało się dokończyć importu. Zwolnij miejsce w przeglądarce i spróbuj ponownie. Zapisane już porównania zostaną pominięte.",
  imported: (count) => `Zaimportowane porównania: ${count}.`,
}

const ua: typeof en = {
  title: "Імпортувати JSON",
  description: "Виберіть файл JSON, експортований з ApproxMate. Файл залишається в цьому браузері.",
  file: "Файл порівнянь",
  choose: "Вибрати файл",
  reading: "Зчитування файлу…",
  ready: "Готові до додавання",
  skipped: "Дублікати",
  noNew: "У файлі немає нових порівнянь.",
  confirm: "Імпортувати порівняння",
  invalidFile: "Виберіть коректний файл порівнянь ApproxMate. Перевірте, що кожен запис містить дві коректні пропозиції.",
  unsupportedVersion: "Цей файл порівнянь використовує непідтримувану версію формату.",
  fileTooLarge: "Виберіть файл порівнянь розміром до 10 МБ.",
  readFailed: "Не вдалося прочитати файл. Виберіть його ще раз.",
  writeFailed: "Не вдалося завершити імпорт. Звільніть місце у сховищі браузера та спробуйте знову. Уже додані порівняння буде пропущено.",
  imported: (count) => `Імпортовано порівнянь: ${count}.`,
}

export const comparisonImportCopy: Record<Lang, typeof en> = { en, pl, ua }
