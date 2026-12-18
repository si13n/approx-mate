export const deletePageCopy = {
  en: {
    title: "Delete your account", language: "Language", back: "Back to account",
    scope: "This permanently removes your ApproxMate account, saved cloud comparisons and all ApproxMate sessions.",
    limits: "It does not delete your Google account, browser-local comparisons or downloaded files. Deleted records may remain in restricted backups during their retention period.",
    verifyTitle: "Verify your identity", verifyDescription: "Choose the same Google account. Nothing is deleted during verification.",
    verify: "Verify with Google", retry: "Verify again", cancel: "Cancel",
    confirmTitle: "Confirm account deletion", verified: "Identity verified. This confirmation is valid for a short time.",
    confirm: "Delete account permanently", warning: "This action cannot be undone.",
    failure: "Verification could not be completed. Choose the same Google account and try again. Recent Google authentication is required.",
    stale: "This confirmation has expired or changed. Verify your identity again.",
    signedOut: "You are signed out. Sign in to your ApproxMate account before continuing.",
    unavailable: "Account deletion is currently unavailable. Try again later.",
    unknown: "We could not confirm deletion. Check your account session before trying again.",
    deletedTitle: "Account deleted", deleted: "Your ApproxMate account and its cloud comparisons were deleted. All ApproxMate sessions have been revoked.",
  },
  pl: {
    title: "Usuń konto", language: "Język", back: "Wróć do konta",
    scope: "To trwale usunie Twoje konto ApproxMate, porównania zapisane w chmurze i wszystkie sesje ApproxMate.",
    limits: "Nie usunie konta Google, porównań zapisanych w przeglądarce ani pobranych plików. Usunięte dane mogą pozostać w chronionych kopiach zapasowych przez okres ich przechowywania.",
    verifyTitle: "Potwierdź tożsamość", verifyDescription: "Wybierz to samo konto Google. Podczas weryfikacji nic nie zostanie usunięte.",
    verify: "Zweryfikuj przez Google", retry: "Zweryfikuj ponownie", cancel: "Anuluj",
    confirmTitle: "Potwierdź usunięcie konta", verified: "Tożsamość potwierdzona. Potwierdzenie jest ważne przez krótki czas.",
    confirm: "Usuń konto na zawsze", warning: "Tej operacji nie można cofnąć.",
    failure: "Nie udało się potwierdzić tożsamości. Wybierz to samo konto Google i spróbuj ponownie. Wymagane jest niedawne uwierzytelnienie w Google.",
    stale: "Potwierdzenie wygasło lub uległo zmianie. Zweryfikuj tożsamość ponownie.",
    signedOut: "Nie jesteś zalogowany. Zaloguj się do konta ApproxMate, aby kontynuować.",
    unavailable: "Usunięcie konta jest obecnie niedostępne. Spróbuj ponownie później.",
    unknown: "Nie udało się potwierdzić usunięcia. Sprawdź sesję konta przed ponowną próbą.",
    deletedTitle: "Konto usunięte", deleted: "Twoje konto ApproxMate i porównania w chmurze zostały usunięte. Wszystkie sesje ApproxMate zostały unieważnione.",
  },
  ua: {
    title: "Видалити обліковий запис", language: "Мова", back: "Повернутися до облікового запису",
    scope: "Це назавжди видалить ваш обліковий запис ApproxMate, порівняння, збережені у хмарі, та всі сеанси ApproxMate.",
    limits: "Це не видалить обліковий запис Google, порівняння у браузері чи завантажені файли. Видалені дані можуть залишатися в захищених резервних копіях протягом строку їх зберігання.",
    verifyTitle: "Підтвердьте особу", verifyDescription: "Виберіть той самий обліковий запис Google. Під час перевірки нічого не видаляється.",
    verify: "Підтвердити через Google", retry: "Повторити перевірку", cancel: "Скасувати",
    confirmTitle: "Підтвердьте видалення", verified: "Особу підтверджено. Підтвердження дійсне протягом короткого часу.",
    confirm: "Видалити обліковий запис назавжди", warning: "Цю дію неможливо скасувати.",
    failure: "Не вдалося підтвердити особу. Виберіть той самий обліковий запис Google і спробуйте ще раз. Потрібна нещодавня автентифікація в Google.",
    stale: "Термін підтвердження минув або воно змінилося. Підтвердьте особу знову.",
    signedOut: "Ви вийшли з облікового запису. Увійдіть до ApproxMate, щоб продовжити.",
    unavailable: "Видалення облікового запису наразі недоступне. Спробуйте пізніше.",
    unknown: "Не вдалося підтвердити видалення. Перевірте сеанс облікового запису перед повторною спробою.",
    deletedTitle: "Обліковий запис видалено", deleted: "Ваш обліковий запис ApproxMate і порівняння у хмарі видалено. Усі сеанси ApproxMate анульовано.",
  },
} as const

export type DeletePageLocale = keyof typeof deletePageCopy
export function deletePageLocale(value: string | null): DeletePageLocale {
  return value === "pl" || value === "ua" ? value : "en"
}
