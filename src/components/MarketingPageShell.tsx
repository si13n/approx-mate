import type { ReactNode } from "react"
import { translations } from "../i18n/translations"
import { useLanguage } from "../lib/useLanguage"
import type { Lang } from "../types"
import { AppShell } from "./AppShell"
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
    <div className="flex min-h-screen flex-col" lang={lang === "ua" ? "uk" : lang}>
      <Header
        lang={lang}
        t={t}
        activePage={activePage}
        onHome={() => {
          window.location.href = "/"
        }}
        onLanguageChange={changeLanguage}
      />
      <AppShell>{children(lang)}</AppShell>
      <Footer t={t} />
    </div>
  )
}
