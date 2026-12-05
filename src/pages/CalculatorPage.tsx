import { useEffect, useMemo, useState } from "react"
import { AppShell } from "../components/AppShell"
import { Footer } from "../components/Footer"
import { Header } from "../components/Header"
import { RecommendedNext } from "../components/RecommendedNext"
import { CalculatorWorkspace } from "../components/calculator/CalculatorWorkspace"
import type { QuickScenario } from "../components/calculator/TargetPanel"
import { TaxProfileModal } from "../components/tax-profile/TaxProfileModal"
import { translations } from "../i18n/translations"
import {
  trackCalculatorUsed,
  trackCurrencyChanged,
  trackLanguageChanged,
  trackModeChanged,
  trackPageView,
  trackQuickScenarioClick,
  trackRecruiterMessageCopy,
  trackTaxProfileOpen,
} from "../lib/analytics"
import { useExchangeRates } from "../lib/exchangeRates"
import { fmt, toPLN } from "../lib/formatting"
import type { HomeCalculatorScenario } from "../lib/homeCalculatorScenario"
import type { ConfirmedJobOffer } from "../lib/jobOfferHandoff"
import {
  convertSalaryPeriod,
  DEFAULT_PAID_DAYS_PER_MONTH,
  HOURS_PER_MONTH,
  toMonthlyAmount,
} from "../lib/salaryPeriod"
import {
  calculateB2BFromGross,
  calculateB2BFromNet,
  calculateUoPFromGross,
  calculateUoPFromNet,
} from "../lib/taxCalculations"
import { useTaxProfile } from "../lib/useTaxProfile"
import type { Currency, InputType, Lang, SalaryInputPeriod } from "../types"

export function CalculatorPage({
  initialScenario,
  jobOffer,
}: {
  initialScenario?: HomeCalculatorScenario
  jobOffer?: ConfirmedJobOffer
}) {
  const [lang, setLang] = useState<Lang>(jobOffer?.lang ?? "en")
  const initialAmount = jobOffer?.amount ?? initialScenario?.amount ?? 5_000
  const jobInputType = jobOffer?.amountKind === "net" ? "net" : "gross"
  const [inputType, setInputType] = useState<InputType>((jobOffer ? jobInputType : initialScenario?.type) ?? "net")
  const [rawAmount, setRawAmount] = useState(String(initialAmount))
  const [currency, setCurrency] = useState<Currency>(jobOffer?.currency ?? initialScenario?.currency ?? "USD")
  const [period, setPeriod] = useState<SalaryInputPeriod>(jobOffer?.period ?? initialScenario?.period ?? "month")
  const [paidDays, setPaidDays] = useState(jobOffer?.paidDaysPerMonth ?? DEFAULT_PAID_DAYS_PER_MONTH)
  const [sliderValue, setSliderValue] = useState(initialAmount)
  const [copied, setCopied] = useState(false)
  const [taxProfileOpen, setTaxProfileOpen] = useState(false)
  const { rates, effectiveDate } = useExchangeRates()
  const { profile, updateProfile, isLoaded } = useTaxProfile()
  const t = translations[lang]
  const amount = Number.parseFloat(rawAmount) || 0
  const hoursPerMonth = HOURS_PER_MONTH
  const quickScenarios = useMemo<QuickScenario[]>(
    () => [
      {
        label: `$3k ${t.netLabel.toLowerCase()}`,
        amount: 3000,
        currency: "USD",
        type: "net",
        period: "month",
      },
      {
        label: `$5k ${t.netLabel.toLowerCase()}`,
        amount: 5000,
        currency: "USD",
        type: "net",
        period: "month",
      },
      {
        label: `20k PLN ${t.grossLabel.toLowerCase()}`,
        amount: 20000,
        currency: "PLN",
        type: "gross",
        period: "month",
      },
      {
        label: `15k PLN ${t.netLabel.toLowerCase()}`,
        amount: 15000,
        currency: "PLN",
        type: "net",
        period: "month",
      },
    ],
    [t],
  )

  useEffect(() => {
    trackPageView()
  }, [])
  useEffect(() => {
    if (amount > 0) trackCalculatorUsed()
  }, [amount])

  const results = useMemo(() => {
    if (!isLoaded) return null
    const monthlyAmount = toMonthlyAmount(amount, period, paidDays)
    const monthlyPLN =
      monthlyAmount > 0 ? toPLN(monthlyAmount, currency, rates) : 0
    const b2b =
      inputType === "gross" || monthlyPLN === 0
        ? calculateB2BFromGross(monthlyPLN, profile)
        : calculateB2BFromNet(monthlyPLN, profile)
    const uop =
      inputType === "gross" || monthlyPLN === 0
        ? calculateUoPFromGross(monthlyPLN, profile)
        : calculateUoPFromNet(monthlyPLN, profile)

    return { b2b, uop }
  }, [amount, currency, inputType, isLoaded, paidDays, period, profile, rates])

  const recruiterMessage = useMemo(() => {
    const type =
      inputType === "net"
        ? t.desiredNet.toLowerCase()
        : t.offeredGross.toLowerCase()
    return t.recruiterMessage(
      fmt(amount, currency, period === "day" && !Number.isInteger(amount) ? 2 : 0),
      type,
      t.salaryPeriod[period],
    )
  }, [amount, currency, inputType, period, t])

  const openTaxProfile = () => {
    setTaxProfileOpen(true)
    trackTaxProfileOpen()
  }

  const applyScenario = (scenario: QuickScenario) => {
    setRawAmount(String(scenario.amount))
    setSliderValue(scenario.amount)
    setCurrency(scenario.currency)
    setInputType(scenario.type)
    setPeriod(scenario.period)
    trackQuickScenarioClick(scenario.label)
  }

  const copyRecruiterMessage = async () => {
    try {
      await navigator.clipboard.writeText(recruiterMessage)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
      trackRecruiterMessageCopy()
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-page text-content">
      <div
        className="relative z-10 flex min-h-screen flex-col"
        data-dialog-background
      >
        <Header
          lang={lang}
          t={t}
          activePage="calculator"
          onHome={() => {
            window.location.href = "/"
          }}
          onLanguageChange={(nextLang) => {
            setLang(nextLang)
            trackLanguageChanged(nextLang)
          }}
        />
        <AppShell>
          {results ? (
            <CalculatorWorkspace
              importedContract={jobOffer?.contract}
              rawAmount={rawAmount}
              amount={amount}
              currency={currency}
              inputType={inputType}
              period={period}
              paidDays={paidDays}
              sliderValue={sliderValue}
              profile={profile}
              quickScenarios={quickScenarios}
              t={t}
              rates={rates}
              rateDate={effectiveDate}
              lang={lang}
              results={results}
              hoursPerMonth={hoursPerMonth}
              recruiterMessage={recruiterMessage}
              copied={copied}
              onAmountChange={setRawAmount}
              onSliderChange={setSliderValue}
              onPaidDaysChange={setPaidDays}
              onCurrencyChange={(nextCurrency) => {
                setCurrency(nextCurrency)
                trackCurrencyChanged(nextCurrency)
              }}
              onInputTypeChange={(nextInputType) => {
                setInputType(nextInputType)
                trackModeChanged(nextInputType)
              }}
              onPeriodChange={(nextPeriod) => {
                const converted = convertSalaryPeriod(
                  amount,
                  period,
                  nextPeriod,
                  paidDays,
                )
                const rounded =
                  nextPeriod === "hour" || nextPeriod === "day"
                    ? Math.round(converted * 100) / 100
                    : Math.round(converted)
                setRawAmount(String(rounded))
                setSliderValue(rounded)
                setPeriod(nextPeriod)
              }}
              onQuickScenario={applyScenario}
              onEditProfile={openTaxProfile}
              onCopy={() => {
                void copyRecruiterMessage()
              }}
            />
          ) : (
            <main
              className="flex min-h-[60vh] items-center justify-center"
              role="status"
              aria-live="polite"
            >
              <span
                className="size-8 animate-spin rounded-full border-2 border-border border-t-primary"
                aria-hidden="true"
              />
              <span className="sr-only">{t.loadingCalculator}</span>
            </main>
          )}
          <RecommendedNext page="calculator" />
        </AppShell>
        <Footer t={t} />
      </div>

      <TaxProfileModal
        open={taxProfileOpen}
        profile={profile}
        t={t}
        onClose={() => setTaxProfileOpen(false)}
        onSave={updateProfile}
      />
    </div>
  )
}
