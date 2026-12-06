import type { JobAmountKind } from "../lib/jobOfferHandoff"
import type { Lang, SalaryInputPeriod } from "../types"

interface ReplyCopy {
  action: string
  useOffer: string
  offerReady: string
  intent: string
  clarify: string
  negotiate: string
  target: string
  generate: string
  message: string
  copyFailed: string
  greeting: string
  range: string
  publishedRange: (range: string) => string
  currencyPeriod: string
  basis: string
  contract: string
  listedTerms: string
  confirmedTerms: (compensation: string, contract: string) => string
  currentOffer: (compensation: string, contract: string) => string
  ask: (target: string) => string
  amountKind: Record<JobAmountKind, string>
  period: Record<SalaryInputPeriod, string>
}

export const recruiterReplyCopy: Record<Lang, ReplyCopy> = {
  en: {
    action: "Draft a reply",
    useOffer: "Use in reply",
    offerReady: "Current offer confirmed for the reply.",
    intent: "Reply goal",
    clarify: "Clarify compensation",
    negotiate: "Negotiate compensation",
    target: "Target amount",
    generate: "Generate draft",
    message: "Message to recruiter",
    copyFailed: "Clipboard access is unavailable. You can select and copy the message manually.",
    greeting: "Hi, thanks for sharing the role.",
    range: "Could you share the compensation range for this role?",
    publishedRange: (range) => `Could you confirm the advertised range of ${range}?`,
    currencyPeriod: "Which currency and pay period apply?",
    basis: "Is the amount gross pay, take-home pay, or an invoice amount excluding VAT?",
    contract: "Which contract type applies?",
    listedTerms: "Could you confirm the compensation and contract terms in the listing?",
    confirmedTerms: (amount, contract) => `I have ${amount} on ${contract} noted. Could you confirm those terms?`,
    currentOffer: (amount, contract) => `I have the current offer noted as ${amount} on ${contract}.`,
    ask: (amount) => `Would you be open to ${amount}?`,
    amountKind: { gross: "gross", invoice: "invoiced before tax, excluding VAT", net: "take-home" },
    period: { hour: "per hour", day: "per day", month: "per month", year: "per year" },
  },
  pl: {
    action: "Przygotuj odpowiedź",
    useOffer: "Użyj w odpowiedzi",
    offerReady: "Bieżąca oferta została potwierdzona do użycia w odpowiedzi.",
    intent: "Cel odpowiedzi",
    clarify: "Dopytaj o wynagrodzenie",
    negotiate: "Negocjuj wynagrodzenie",
    target: "Oczekiwana kwota",
    generate: "Utwórz szkic",
    message: "Wiadomość do rekrutera",
    copyFailed: "Brak dostępu do schowka. Możesz zaznaczyć i skopiować treść ręcznie.",
    greeting: "Dzień dobry, dziękuję za przesłanie oferty.",
    range: "Czy mogę prosić o podanie widełek wynagrodzenia dla tego stanowiska?",
    publishedRange: (range) => `Czy mogę prosić o potwierdzenie widełek z ogłoszenia (${range})?`,
    currencyPeriod: "W jakiej walucie i za jaki okres podano kwotę?",
    basis: "Czy to wynagrodzenie brutto, kwota na rękę czy kwota faktury bez VAT?",
    contract: "Jaki rodzaj umowy jest przewidziany?",
    listedTerms: "Czy mogę prosić o potwierdzenie wynagrodzenia i rodzaju umowy z ogłoszenia?",
    confirmedTerms: (amount, contract) => `Mam zapisaną kwotę ${amount} przy umowie ${contract}. Czy mogę prosić o potwierdzenie tych warunków?`,
    currentOffer: (amount, contract) => `Obecna oferta to ${amount} przy umowie ${contract}.`,
    ask: (amount) => `Czy możemy porozmawiać o stawce ${amount}?`,
    amountKind: { gross: "brutto", invoice: "na fakturze przed podatkiem, bez VAT", net: "na rękę" },
    period: { hour: "za godzinę", day: "za dzień", month: "miesięcznie", year: "rocznie" },
  },
  ua: {
    action: "Підготувати відповідь",
    useOffer: "Використати у відповіді",
    offerReady: "Поточну пропозицію підтверджено для відповіді.",
    intent: "Мета відповіді",
    clarify: "Уточнити оплату",
    negotiate: "Обговорити оплату",
    target: "Бажана сума",
    generate: "Створити чернетку",
    message: "Повідомлення рекрутеру",
    copyFailed: "Буфер обміну недоступний. Можна виділити та скопіювати повідомлення вручну.",
    greeting: "Добрий день! Дякую, що поділилися вакансією.",
    range: "Підкажіть, будь ласка, який діапазон оплати для цієї посади?",
    publishedRange: (range) => `Чи можете підтвердити вказаний в оголошенні діапазон ${range}?`,
    currencyPeriod: "У якій валюті й за який період вказано суму?",
    basis: "Це зарплата брутто, сума на руки чи сума рахунку без ПДВ?",
    contract: "Який тип договору передбачено?",
    listedTerms: "Чи можете підтвердити умови оплати й тип договору з оголошення?",
    confirmedTerms: (amount, contract) => `Ідеться про ${amount} за договором ${contract}. Чи можете підтвердити ці умови?`,
    currentOffer: (amount, contract) => `Поточна пропозиція становить ${amount} за договором ${contract}.`,
    ask: (amount) => `Чи можемо обговорити суму ${amount}?`,
    amountKind: { gross: "брутто", invoice: "за рахунком до сплати податків, без ПДВ", net: "на руки" },
    period: { hour: "за годину", day: "за день", month: "на місяць", year: "на рік" },
  },
}
