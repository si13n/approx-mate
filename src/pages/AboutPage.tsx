import { PageHero, PageIntro } from "../components/PageHero"
import aboutIcon from "../assets/logo-mark.svg"
import { MarketingPageShell } from "../components/MarketingPageShell"
import { marketingCopy } from "../i18n/marketing"
import "./StaticPages.css"

const repository = "https://github.com/si13n/approx-mate"
const projectLinks = [repository, `${repository}/issues/15`, `${repository}/issues`, `${repository}/blob/main/LICENSE`]

export function AboutPage() {
  return (
    <MarketingPageShell activePage="about">
      {(lang) => {
        const copy = marketingCopy[lang]
        return (
          <>
            <PageHero title={copy.aboutTitle} icon={aboutIcon} />
            <PageIntro>{copy.aboutIntro}</PageIntro>
            <section aria-labelledby="factory-heading" className="grid gap-4">
              <h2 id="factory-heading" className="font-display text-xl font-semibold tracking-tight">{copy.factory}</h2>
              <div className="grid gap-3 tablet:grid-cols-2">
                {copy.roles.map(([title, description]) => (
                  <article key={title} className="static-page__card">
                    <h3>{title}</h3>
                    <p>{description}</p>
                  </article>
                ))}
              </div>
            </section>
            <section aria-labelledby="project-heading" className="static-page__note">
              <h2 id="project-heading">{copy.project[0]}</h2>
              <p>{copy.project[1]}</p>
              <ul className="flex flex-wrap gap-x-5 gap-y-2">
                {copy.projectLinks.map((label, index) => (
                  <li key={label}><a href={projectLinks[index]} className="inline-flex min-h-11 items-center rounded-control text-sm font-semibold text-action underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">{label}</a></li>
                ))}
              </ul>
            </section>
          </>
        )
      }}
    </MarketingPageShell>
  )
}
