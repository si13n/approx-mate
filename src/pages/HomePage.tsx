import { useMemo, useState } from "react"
import { CURRENT_TAX_YEAR, DEFAULT_TAX_PROFILE } from "../config/tax"
import { Footer } from "../components/Footer"
import { Header } from "../components/Header"
import { Button } from "../components/ui/Button"
import { translations } from "../i18n/translations"
import { trackLanguageChanged } from "../lib/analytics"
import {
  HOME_GROSS_MIN,
  isHomeGrossAmount,
  openCalculatorWithHomeGross,
} from "../lib/homeCalculatorScenario"
import { MAX_MONTHLY_PLN_SLIDER_AMOUNT } from "../lib/salaryPeriod"
import { calculateB2BFromGross } from "../lib/taxCalculations"
import type { Lang } from "../types"
import "./HomePage.css"

const formatAmount = (amount: number) =>
  Math.round(amount).toLocaleString("pl-PL")

function SalarySlider({
  sliderValue,
  onSliderChange,
}: {
  sliderValue: number
  onSliderChange: (value: number) => void
}) {
  const fraction =
    (sliderValue - HOME_GROSS_MIN) / (MAX_MONTHLY_PLN_SLIDER_AMOUNT - HOME_GROSS_MIN)
  // Align the fill with the centre of the 26px mobile thumb.
  const trackWidth = `calc(${fraction * 100}% + ${13 - fraction * 26}px)`

  return (
    <div className="home-slider">
      <div className="home-slider__track-area">
        <div className="home-slider__track" />
        <div
          className="home-slider__active-track"
          style={{ width: trackWidth }}
        />
        <input
          type="range"
          min={HOME_GROSS_MIN}
          max={MAX_MONTHLY_PLN_SLIDER_AMOUNT}
          step={100}
          value={sliderValue}
          aria-label="Monthly gross salary in PLN"
          onChange={(event) => onSliderChange(event.currentTarget.valueAsNumber)}
          className="new-home-salary-slider"
        />
      </div>
      <div className="home-slider__labels">
        <span>{formatAmount(HOME_GROSS_MIN)}</span>
        <span>{formatAmount(MAX_MONTHLY_PLN_SLIDER_AMOUNT)}</span>
      </div>
    </div>
  )
}

export function HomePage() {
  const [amountInput, setAmountInput] = useState(() => formatAmount(22_000))
  const [lang, setLang] = useState<Lang>("en")
  const t = translations[lang]
  const digits = amountInput.replace(/\s/g, "")
  const parsedAmount = /^\d+$/.test(digits) ? Number(digits) : NaN
  const amount = isHomeGrossAmount(parsedAmount) ? parsedAmount : null
  const sliderValue = Math.min(
    MAX_MONTHLY_PLN_SLIDER_AMOUNT,
    Math.max(HOME_GROSS_MIN, parsedAmount || HOME_GROSS_MIN),
  )

  const netAfterCosts = useMemo(() => {
    if (amount === null) return null
    const calculation = calculateB2BFromGross(amount, DEFAULT_TAX_PROFILE)
    return Math.max(0, calculation.monthlyNet - 1000)
  }, [amount])

  return (
    <div className="home-page">
      <div className="home-editorial home-editorial--left" aria-hidden="true">
        <span>Numbers</span>
        <span>for a</span>
        <span>brighter</span>
        <span>tomorrow</span>
        <span>·</span>
      </div>
      <div className="home-editorial home-editorial--right" aria-hidden="true">
        <span>Better</span>
        <span>jobs</span>
        <span>brighter</span>
        <span>futures</span>
        <span>·</span>
      </div>

      <div className="home-page__content">
        <Header
          lang={lang}
          t={t}
          onHome={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          onLanguageChange={(nextLang) => {
            setLang(nextLang)
            trackLanguageChanged(nextLang)
          }}
        />

        <main className="home-main">
          <section className="home-hero">
            <h1 className="home-hero__title">
              <span className="home-hero__title-desktop">
                Know what the offer
                <br />
                is really worth.
              </span>
              <span className="home-hero__title-mobile">
                Know what the
                <br />
                offer is really
                <br />
                worth.
              </span>
            </h1>
            <p className="home-hero__subtitle">
              Enter your offer and instantly see what you&apos;ll really take
              home in Poland.
            </p>
          </section>

          <form
            className="home-calculator-region"
            onSubmit={(event) => {
              event.preventDefault()
              if (amount !== null) openCalculatorWithHomeGross(amount)
            }}
          >
            <section
              className="home-calculator-controls"
              aria-label="Salary calculator preview"
            >
              <div className="home-amount">
                <input
                  className="home-amount__value"
                  type="text"
                  inputMode="numeric"
                  size={7}
                  aria-label={t.homeGrossAmount}
                  aria-invalid={amount === null}
                  aria-describedby={amount === null ? "home-amount-error" : undefined}
                  value={amountInput}
                  onChange={(event) => setAmountInput(event.currentTarget.value)}
                  onBlur={() => {
                    if (amount !== null) setAmountInput(formatAmount(amount))
                  }}
                />
                <span className="home-amount__unit">PLN / month</span>
              </div>

              <SalarySlider
                sliderValue={sliderValue}
                onSliderChange={(value) => setAmountInput(formatAmount(value))}
              />
              {amount === null && (
                <p className="home-amount__error" id="home-amount-error" role="status">
                  {t.homeGrossAmountRange(
                    formatAmount(HOME_GROSS_MIN),
                    formatAmount(MAX_MONTHLY_PLN_SLIDER_AMOUNT),
                  )}
                </p>
              )}
            </section>

            <section className="home-result" aria-live="polite">
              <div className="home-result__main">
                <span className="home-result__lead">You keep</span>
                <span className="home-result__value">
                  {netAfterCosts === null ? "—" : formatAmount(netAfterCosts)}
                </span>
                <span className="home-result__currency">PLN</span>
              </div>
              <p className="home-result__assumptions">
                B2B · Ryczałt 12% · Poland · {CURRENT_TAX_YEAR}
              </p>
              <Button
                type="submit"
                variant="brand"
                disabled={amount === null}
                className="home-result__cta"
                style={{
                  background:
                    "linear-gradient(100deg, #7a45fa 0%, #40abff 100%)",
                  fontWeight: 500,
                }}
              >
                Calculate in detail →
              </Button>
            </section>
          </form>
        </main>

        <Footer t={t} />
      </div>
    </div>
  )
}
