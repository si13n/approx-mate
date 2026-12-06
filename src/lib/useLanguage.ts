import { useLayoutEffect, useState } from "react"
import { htmlLanguage, siteCopy } from "../i18n/site"
import type { Lang } from "../types"
import { trackLanguageChanged } from "./analytics"

const storageKey = "approxmate.language"

function savedLanguage(): Lang | undefined {
  try {
    const value = localStorage.getItem(storageKey)
    if (value === "en" || value === "pl" || value === "ua") return value
  } catch {
    // The active language can still be changed if storage is unavailable.
  }
}

export function useLanguage(initial?: Lang) {
  const [lang, setLang] = useState<Lang>(() => savedLanguage() ?? initial ?? "en")

  useLayoutEffect(() => {
    document.documentElement.lang = htmlLanguage[lang]
    document.title = siteCopy[lang].title
  }, [lang])

  function changeLanguage(value: Lang) {
    if (value === lang) return
    setLang(value)
    try {
      localStorage.setItem(storageKey, value)
    } catch {
      // The active language can still be changed if storage is unavailable.
    }
    trackLanguageChanged(value)
  }

  return [lang, changeLanguage] as const
}
