import calculatorIcon from "../assets/job-xray/calculator.svg"
import scanIcon from "../assets/recommendations/job-xray.svg"
import compareIcon from "../assets/job-xray/compare.svg"

const icons = [calculatorIcon, scanIcon, compareIcon]
const destinations = ["/calculator", "/job-xray", "/compare"]

export function ToolCards({ heading, tools }: { heading: string; tools: readonly (readonly [string, string, string])[] }) {
  return (
    <section aria-labelledby="tools-heading" className="grid gap-4">
      <h2 id="tools-heading" className="font-display text-xl font-semibold tracking-tight">{heading}</h2>
      <div className="static-page__grid">
        {tools.map(([name, description, action], index) => (
          <article key={name} className="static-page__card">
            <span className={`grid size-10 place-items-center rounded-xl ${index === 0 ? "bg-contract-uop" : "bg-contract-b2b"}`}>
              <img src={icons[index]} width="22" height="22" alt="" />
            </span>
            <h3>{name}</h3>
            <p>{description}</p>
            <a href={destinations[index]} className="font-medium underline-offset-4 hover:underline">{action} <span aria-hidden="true">→</span></a>
          </article>
        ))}
      </div>
    </section>
  )
}
