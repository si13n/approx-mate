import type { CvMatchStatus } from "../lib/cvMatch"
import type { JobAnalysisError } from "../lib/jobAnalysis"
import type { Lang } from "../types"

interface CvMatchCopy {
  trigger: string
  cv: string
  disclosure: string
  action: string
  retry: string
  pending: string
  clearCv: string
  clearResult: string
  title: string
  questions: string
  statuses: Record<CvMatchStatus, string>
  verdict: Record<"supported" | "mixed" | "limited" | "preferredOnly", string>
  clarify: (requirement: string) => string
  fallbackQuestions: [string, string]
  errors: Partial<Record<JobAnalysisError, string>> & { AI_UNAVAILABLE: string }
}

export const cvMatchCopy: Record<Lang, CvMatchCopy> = {
  en: {
    trigger: "Check my fit",
    cv: "Paste your CV as text",
    disclosure: "We send this text and the extracted job requirements to OpenAI for matching. Remove contact details before pasting.",
    action: "Compare CV",
    retry: "Try again",
    pending: "Comparing your CV with the job requirements…",
    clearCv: "Clear CV",
    clearResult: "Clear match",
    title: "CV match",
    questions: "Questions for the recruiter",
    statuses: { confirmed: "Confirmed in CV", related: "Related experience", not_shown: "Not shown in CV" },
    verdict: {
      supported: "Your CV supports the required qualifications identified in this listing.",
      mixed: "Your CV shows relevant experience. Review the required qualifications that still need evidence.",
      limited: "Your CV gives little evidence for the required qualifications. Check whether it leaves out relevant experience.",
      preferredOnly: "The listing gives preferred qualifications to compare. Ask the recruiter which qualifications are essential.",
    },
    clarify: (requirement) => `What experience would you accept for “${requirement}”?`,
    fallbackQuestions: ["Which qualifications matter most in the first three months?", "How do you assess relevant experience during the interview?"],
    errors: {
      JOB_INPUT_INVALID: "Paste your CV as text and try again.",
      JOB_INPUT_TOO_LONG: "Shorten your CV to 16,000 characters or fewer.",
      AI_UNAVAILABLE: "CV matching is temporarily unavailable. Try again.",
      AI_TIMEOUT: "The match took too long. Try again.",
      AI_RATE_LIMITED: "Too many analyses. Wait a moment and try again.",
      AI_INVALID_OUTPUT: "We could not verify the match. Try again.",
    },
  },
  pl: {
    trigger: "Sprawdź dopasowanie",
    cv: "Wklej treść swojego CV",
    disclosure: "Przekazujemy treść CV i wymagania z ogłoszenia do OpenAI w celu porównania. Przed wklejeniem usuń dane kontaktowe.",
    action: "Porównaj CV",
    retry: "Spróbuj ponownie",
    pending: "Porównujemy CV z wymaganiami…",
    clearCv: "Wyczyść CV",
    clearResult: "Wyczyść wynik",
    title: "Dopasowanie CV",
    questions: "Pytania do rekrutera",
    statuses: { confirmed: "Potwierdzone w CV", related: "Pokrewne doświadczenie", not_shown: "Brak potwierdzenia w CV" },
    verdict: {
      supported: "Twoje CV potwierdza wymagane kwalifikacje wskazane w ogłoszeniu.",
      mixed: "Twoje CV opisuje istotne doświadczenie. Sprawdź, które wymagane kwalifikacje warto jeszcze udokumentować.",
      limited: "Twoje CV w niewielkim stopniu potwierdza wymagane kwalifikacje. Sprawdź, czy można uzupełnić je o istotne doświadczenie.",
      preferredOnly: "Ogłoszenie podaje kwalifikacje mile widziane. Zapytaj rekrutera, które z nich są niezbędne.",
    },
    clarify: (requirement) => `Jakie doświadczenie spełnia wymaganie „${requirement}”?`,
    fallbackQuestions: ["Które kwalifikacje są najważniejsze w pierwszych trzech miesiącach?", "Jak sprawdzacie doświadczenie podczas rozmowy rekrutacyjnej?"],
    errors: {
      JOB_INPUT_INVALID: "Wklej treść CV i spróbuj ponownie.",
      JOB_INPUT_TOO_LONG: "Skróć treść CV do 16 000 znaków.",
      AI_UNAVAILABLE: "Porównanie CV jest chwilowo niedostępne. Spróbuj ponownie.",
      AI_TIMEOUT: "Porównanie trwało zbyt długo. Spróbuj ponownie.",
      AI_RATE_LIMITED: "Za dużo analiz. Poczekaj chwilę i spróbuj ponownie.",
      AI_INVALID_OUTPUT: "Nie udało się zweryfikować dopasowania. Spróbuj ponownie.",
    },
  },
  ua: {
    trigger: "Перевірити відповідність",
    cv: "Вставте текст свого резюме",
    disclosure: "Ми надсилаємо текст резюме й вимоги вакансії до OpenAI для порівняння. Перед вставленням видаліть контактні дані.",
    action: "Порівняти резюме",
    retry: "Спробувати ще раз",
    pending: "Порівнюємо резюме з вимогами вакансії…",
    clearCv: "Очистити резюме",
    clearResult: "Очистити результат",
    title: "Відповідність резюме",
    questions: "Запитання рекрутеру",
    statuses: { confirmed: "Підтверджено в резюме", related: "Суміжний досвід", not_shown: "Немає підтвердження в резюме" },
    verdict: {
      supported: "Ваше резюме підтверджує обов’язкові вимоги, визначені в оголошенні.",
      mixed: "У резюме є релевантний досвід. Перевірте, які обов’язкові вимоги варто ще підтвердити.",
      limited: "У резюме мало підтверджень обов’язкових вимог. Перевірте, чи можна додати релевантний досвід.",
      preferredOnly: "В оголошенні наведено бажані кваліфікації. Запитайте рекрутера, які з них обов’язкові.",
    },
    clarify: (requirement) => `Який досвід відповідає вимозі «${requirement}»?`,
    fallbackQuestions: ["Які навички найважливіші в перші три місяці?", "Як ви оцінюєте релевантний досвід під час співбесіди?"],
    errors: {
      JOB_INPUT_INVALID: "Вставте текст резюме й спробуйте ще раз.",
      JOB_INPUT_TOO_LONG: "Скоротіть текст резюме до 16 000 символів.",
      AI_UNAVAILABLE: "Порівняння резюме тимчасово недоступне. Спробуйте ще раз.",
      AI_TIMEOUT: "Порівняння тривало задовго. Спробуйте ще раз.",
      AI_RATE_LIMITED: "Забагато аналізів. Зачекайте трохи й спробуйте ще раз.",
      AI_INVALID_OUTPUT: "Не вдалося перевірити відповідність. Спробуйте ще раз.",
    },
  },
}
