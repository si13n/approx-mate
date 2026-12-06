import { jobPreviewCopy } from "../../i18n/jobPreview"
import { jobResultCopy } from "../../i18n/jobResult"
import { jobXRayCopy } from "../../i18n/jobXRay"
import { localeByLanguage } from "../../i18n/site"
import type { Lang } from "../../types"
import locationIcon from "../../assets/job-xray/location.png"
import workModeIcon from "../../assets/job-xray/work-mode.png"
import contractIcon from "../../assets/job-xray/contract.png"
import scheduleIcon from "../../assets/job-xray/schedule.png"
import experienceIcon from "../../assets/job-xray/experience.png"
import englishIcon from "../../assets/job-xray/english.png"
import redFlagIcon from "../../assets/job-xray/red-flag.svg"

const skills = ["React", "TypeScript", "CI/CD", "Docker"]

export function JobXRayPreview({ lang }: { lang: Lang }) {
  const copy = jobPreviewCopy[lang]
  const fields = jobXRayCopy[lang].fields
  const result = jobResultCopy[lang]
  const details = [
    { label: fields.location, value: "Kraków", icon: locationIcon },
    { label: fields.workMode, value: copy.mode, icon: workModeIcon },
    { label: fields.contract, value: copy.contract, icon: contractIcon },
    { label: copy.schedule, value: copy.fullTime, icon: scheduleIcon },
    { label: result.fields.experience, value: copy.duration, icon: experienceIcon },
    { label: copy.english, value: "B2+", icon: englishIcon },
  ]
  const amount = new Intl.NumberFormat(localeByLanguage[lang], {
    style: "currency", currency: "USD", maximumFractionDigits: 0,
  }).format(10_000)
  return (
    <section className="xray-results" aria-labelledby="xray-job-title">
      <div className="xray-identity">
        <h2 id="xray-job-title">{copy.role}</h2>
        <p className="xray-source">
          <span>{copy.company}</span>
        </p>
      </div>

      <div className="xray-decision">
        <div className="xray-snapshot">
          <section className="xray-score" aria-labelledby="xray-score-heading">
            <h3 id="xray-score-heading">{result.score}</h3>
            <p className="xray-score-value"><strong>78</strong><span>/ 100</span></p>
            <p className="xray-score-label">{result.labels.clear}</p>
            <div className="xray-score-track" aria-hidden="true"><span /></div>
          </section>
          <section className="xray-compensation" aria-labelledby="xray-compensation-heading">
            <h3 id="xray-compensation-heading">{fields.salary}</h3>
            <p>{amount}</p>
          </section>
        </div>
        <section className="xray-summary" aria-labelledby="xray-summary-heading">
          <h3 id="xray-summary-heading"><span aria-hidden="true">✦</span> {result.summary}</h3>
          <p>{copy.summary}</p>
        </section>
      </div>

      <section className="xray-glance" aria-labelledby="xray-glance-heading">
        <h3 id="xray-glance-heading">{copy.details}</h3>
        <dl>
          {details.map(({ label, value, icon }) => (
            <div className="xray-detail" key={label}>
              <img src={icon} alt="" width="18" height="18" />
              <div><dt>{label}</dt><dd>{value}</dd></div>
            </div>
          ))}
        </dl>
      </section>

      <div className="xray-essentials">
        <section className="xray-card xray-skills" aria-labelledby="xray-skills-heading">
          <h3 id="xray-skills-heading">{copy.qualifications}</h3>
          <ul>{skills.map((skill) => <li key={skill}>{skill}</li>)}</ul>
        </section>
        <section className="xray-card xray-responsibilities" aria-labelledby="xray-responsibilities-heading">
          <h3 id="xray-responsibilities-heading">{result.lists.responsibilities}</h3>
          <ul>{copy.responsibilities.map((item) => <li key={item}><span aria-hidden="true">✓</span>{item}</li>)}</ul>
        </section>
        <section className="xray-card xray-flags" aria-labelledby="xray-flags-heading">
          <h3 id="xray-flags-heading">{result.lists.risks}</h3>
          <ul>{copy.risks.map((flag) => <li key={flag}><img src={redFlagIcon} alt="" />{flag}</li>)}</ul>
        </section>
      </div>

      <section className="xray-questions" aria-labelledby="xray-questions-heading">
        <h3 id="xray-questions-heading">{result.questionsTitle}</h3>
        <div className="xray-questions-actions">
          <ol>{copy.questions.map((question) => <li key={question}>{question}</li>)}</ol>
        </div>
      </section>
    </section>
  )
}
