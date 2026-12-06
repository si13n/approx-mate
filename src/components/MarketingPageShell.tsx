import type { ReactNode } from "react"
import { translations } from "../i18n/translations"
import { useLanguage } from "../lib/useLanguage"
import type { Lang } from "../types"
import { Footer } from "./Footer"
import { Header } from "./Header"

type MarketingPage = "how-it-works" | "about"

export function MarketingPageShell({
  activePage,
  children,
}: {
  activePage: MarketingPage
  children: (lang: Lang) => ReactNode
}) {
  const [lang, changeLanguage] = useLanguage()
  const t = translations[lang]

  return (
    <div className="static-page" lang={lang === "ua" ? "uk" : lang}>
      <Header
        lang={lang}
        t={t}
        activePage={activePage}
        onHome={() => {
          window.location.href = "/"
        }}
        onLanguageChange={changeLanguage}
      />
      {children(lang)}
      <Footer t={t} />
    </div>
  )
}
