import { PageHero, PageIntro } from "../components/PageHero"
import workflowIcon from "../assets/job-xray/calculator.svg"
import { MarketingPageShell } from "../components/MarketingPageShell"
import { ToolCards } from "../components/MarketingContent"
import { DEFAULT_TAX_RULES } from "../config/tax"
import { marketingCopy } from "../i18n/marketing"
import { localeByLanguage } from "../i18n/site"
import "./StaticPages.css"

const sourceLinks = [
  "https://github.com/si13n/approx-mate/blob/main/docs/TAX_RULES_POLAND.md",
  "https://nbp.pl/statystyka-i-sprawozdawczosc/kursy/tabela-a/",
]

export function HowItWorksPage() {
  return (
    <MarketingPageShell activePage="how-it-works">
      {(lang) => {
        const copy = marketingCopy[lang]
        const locale = localeByLanguage[lang]
        const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 })
        const rates = [
          DEFAULT_TAX_RULES.b2b.ryczaltRates,
          DEFAULT_TAX_RULES.uop.taxBrackets.map(({ rate }) => rate),
        ]

        return (
          <>
            <PageHero title={copy.howTitle} icon={workflowIcon} />
            <PageIntro>{copy.howIntro}</PageIntro>
            <ToolCards heading={copy.toolsHeading} tools={copy.tools} />
            <section aria-labelledby="method-heading" className="grid gap-4">
              <h2 id="method-heading" className="font-display text-xl font-semibold tracking-tight">{copy.method}</h2>
              <ol className="static-page__grid">
                {copy.steps.map(([title, description]) => (
                  <li key={title} className="static-page__card">
                    <h3>{title}</h3>
                    <p>{description}</p>
                  </li>
                ))}
              </ol>
            </section>
            <section aria-labelledby="tax-heading" className="grid gap-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="tax-heading" className="font-display text-xl font-semibold tracking-tight">{copy.taxTitle}</h2>
                <span className="text-sm text-text-secondary">{copy.taxYear(DEFAULT_TAX_RULES.year)}</span>
              </div>
              <div className="grid gap-3 tablet:grid-cols-2">
                {copy.tax.map(([title, description], index) => (
                  <article key={title} className="static-page__card">
                    <h3>{title}</h3>
                    <p>{description}</p>
                    <dl className="mt-1 border-t border-border-subtle pt-3 text-sm">
                      <dt className="text-text-secondary">{copy.taxRates}</dt>
                      <dd className="mt-1 font-semibold tabular-nums">{rates[index].map((rate) => percent.format(rate)).join(" · ")}</dd>
                    </dl>
                  </article>
                ))}
              </div>
            </section>
            <section className="static-page__note" aria-labelledby="tax-limits-heading">
              <h2 id="tax-limits-heading">{copy.limits[0]}</h2>
              <p>{copy.limits[1]}</p>
              <ul className="flex flex-wrap gap-x-5 gap-y-2">
                {copy.methodLinks.map((label, index) => (
                  <li key={label}><a href={sourceLinks[index]} className="inline-flex min-h-11 items-center rounded-control text-sm font-semibold text-action underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">{label}</a></li>
                ))}
              </ul>
            </section>
          </>
        )
      }}
    </MarketingPageShell>
  )
}
