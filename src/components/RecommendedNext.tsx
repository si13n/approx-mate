import { useId } from "react"
import { fmt } from "../lib/formatting"
import { translations } from "../i18n/translations"
import { siteCopy } from "../i18n/site"
import type { Lang } from "../types"
import compareIcon from "../assets/job-xray/compare.svg"
import calculatorIcon from "../assets/job-xray/calculator.svg"
import jobXRayIcon from "../assets/recommendations/job-xray.svg"
import "./RecommendedNext.css"

const featureStyle = {
  "job-xray": { icon: jobXRayIcon, tone: "blue" },
  compare: { icon: compareIcon, tone: "purple" },
  calculator: { icon: calculatorIcon, tone: "blue" },
}

const pageFeatures = {
  calculator: ["job-xray", "compare"],
  "job-xray": ["compare", "calculator"],
} as const

export function RecommendedNext({ page, lang }: { page: keyof typeof pageFeatures; lang: Lang }) {
  const headingId = useId()
  const copy = siteCopy[lang]
  const t = translations[lang]
  return (
    <section className={`recommended-next recommended-next--${page}`} aria-labelledby={headingId}>
      <div className="recommended-next__heading">
        <h2 id={headingId}>{copy.recommended.heading}</h2>
      </div>
      <div className="recommended-next__grid">
        {pageFeatures[page].map((feature) => {
          const style = featureStyle[feature]
          const card = copy.recommended.features[feature]
          return (
            <article className={`recommendation-card recommendation-card--${style.tone}`} key={feature}>
              <div className="recommendation-card__heading">
                <div className="recommendation-card__icon"><img src={style.icon} alt="" /></div>
                <div><h3>{copy.nav[feature]}</h3><p>{card.description}</p></div>
              </div>
              {feature === "calculator" && (
                <div className="recommendation-card__preview">
                  <dl><dt>{t.desiredNet}</dt><dd>{fmt(5000, "USD", 0, t.locale)}</dd></dl>
                  <span aria-hidden="true">→</span>
                  <dl><dt>{t.offeredGross}</dt><dd>≈ {fmt(7000, "USD", 0, t.locale)}</dd></dl>
                </div>
              )}
              <a href={`/${feature}`} className="recommendation-card__action flex items-center gap-1 rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                {card.action} <span aria-hidden="true">→</span>
              </a>
            </article>
          )
        })}
      </div>
    </section>
  )
}
