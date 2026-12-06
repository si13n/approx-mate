import { PageHero } from "../components/PageHero"
import workflowIcon from "../assets/job-xray/calculator.svg"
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
            <PageHero title={copy.howTitle} intro={copy.howIntro} icon={workflowIcon} />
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
