import { StrictMode, type ReactNode } from "react"
import ReactDOM from "react-dom/client"
import { takeCalculatorOffer } from "./lib/compareOfferHandoff"
import { takeJobOffer } from "./lib/jobOfferHandoff"
import { takeHomeCalculatorScenario } from "./lib/homeCalculatorScenario"
import { CalculatorPage } from "./pages/CalculatorPage"
import { ComparePage } from "./pages/ComparePage"
import { HomePage } from "./pages/HomePage"
import { JobXRayPage } from "./pages/JobXRayPage"
import { AboutPage } from "./pages/AboutPage"
import { HowItWorksPage } from "./pages/HowItWorksPage"
import "./index.css"

const pathname = window.location.pathname.replace(/\/+$/, "") || "/"

let page: ReactNode

if (pathname === "/") {
  page = <HomePage />
} else if (pathname === "/calculator") {
  page = <CalculatorPage initialScenario={takeHomeCalculatorScenario()} jobOffer={takeJobOffer("calculator")?.offer} />
} else if (pathname === "/compare") {
  const handoff = takeJobOffer("compare")
  const jobOffer = handoff && handoff.destination !== "calculator"
    ? { offer: handoff.offer, slot: handoff.destination, conditions: handoff.conditions }
    : undefined
  page = <ComparePage initialOffer={takeCalculatorOffer()} jobOffer={jobOffer} />
} else if (pathname === "/job-xray") {
  page = <JobXRayPage />
} else if (pathname === "/how-it-works") {
  page = <HowItWorksPage />
} else if (pathname === "/about") {
  page = <AboutPage />
} else {
  page = <HomePage />
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <StrictMode>{page}</StrictMode>,
)
