import { MarketingPageShell } from "../components/MarketingPageShell"
import { ToolCards } from "../components/MarketingContent"
import { marketingCopy } from "../i18n/marketing"
import "./StaticPages.css"

export function HowItWorksPage() {
  return (
    <MarketingPageShell activePage="how-it-works">
      {(lang) => {
        const copy = marketingCopy[lang]
        return (
          <main className="static-page__main">
            <section className="static-page__hero static-page__hero--center" aria-labelledby="how-heading">
              <h1 id="how-heading">{copy.howTitle}</h1>
              <p>{copy.howIntro}</p>
            </section>
            <ToolCards heading={copy.toolsHeading} tools={copy.tools} />
            <section className="static-page__note">
              <h2>{copy.assumptions}</h2>
              <p>{copy.assumptionsText}</p>
            </section>
          </main>
        )
      }}
    </MarketingPageShell>
  )
}
