import { MarketingPageShell } from "../components/MarketingPageShell"
import { ToolCards } from "../components/MarketingContent"
import { marketingCopy } from "../i18n/marketing"
import "./StaticPages.css"

export function AboutPage() {
  return (
    <MarketingPageShell activePage="about">
      {(lang) => {
        const copy = marketingCopy[lang]
        return (
          <main className="static-page__main">
            <section className="static-page__hero" aria-labelledby="about-heading">
              <h1 id="about-heading">{copy.aboutTitle}</h1>
              <p>{copy.aboutIntro}</p>
            </section>
            <ToolCards heading={copy.toolsHeading} tools={copy.tools} />
            <section className="static-page__note">
              <h2>{copy.project}</h2>
              <p>{copy.projectText}</p>
            </section>
          </main>
        )
      }}
    </MarketingPageShell>
  )
}
