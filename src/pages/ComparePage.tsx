import { PageHero, PageIntro } from "../components/PageHero"
import { useLanguage } from "../lib/useLanguage"
import compareIcon from "../assets/job-xray/compare.svg"
import { useEffect, useRef, useState } from "react"
import { AppShell } from "../components/AppShell"
import { Footer } from "../components/Footer"
import { Header } from "../components/Header"
import { CompareOfferCard } from "../components/compare/CompareOfferCard"
import { MarketBenchmark } from "../components/compare/MarketBenchmark"
import { SavedComparisons } from "../components/compare/SavedComparisons"
import { TaxProfileModal } from "../components/tax-profile/TaxProfileModal"
import { Button } from "../components/ui/Button"
import { CURRENT_TAX_YEAR } from "../config/tax"
import { compareTranslations } from "../i18n/compare"
import { savedComparisonsCopy } from "../i18n/savedComparisons"
import { translations } from "../i18n/translations"
import { trackComparisonEvent, trackTaxProfileOpen } from "../lib/analytics"
import { emptyOffer, loadCompareDrafts, saveCompareDrafts, type OfferDraft } from "../lib/compareDrafts"
import { estimateComparisonOffer, type OfferCompensation } from "../lib/compareOffers"
import { formatRateDate, useExchangeRates } from "../lib/exchangeRates"
import { fmt } from "../lib/formatting"
import type { CompareSlot, ConfirmedJobOffer } from "../lib/jobOfferHandoff"
import { useTaxProfile } from "../lib/useTaxProfile"

export function ComparePage({ initialOffers, jobOffer }: {
  initialOffers?: Partial<Record<CompareSlot, OfferCompensation>>
  jobOffer?: { offer: ConfirmedJobOffer; slot: CompareSlot }
}) {
  const [lang, changeLanguage] = useLanguage(jobOffer?.offer.lang)
  const [offers, setOffers] = useState(() => {
    const drafts = loadCompareDrafts()
    const incomingOffers = jobOffer ? { [jobOffer.slot]: jobOffer.offer } : initialOffers
    for (const slot of ["A", "B"] as const) {
      const incoming = incomingOffers?.[slot]
      if (!incoming) continue
      const { amount, contract, currency, period, paidDaysPerMonth } = incoming
      const blank = emptyOffer(contract)
      drafts[slot] = {
        ...blank, amount: String(amount), currency, period, paidDaysPerMonth,
      }
    }
    return drafts
  })
  const { A: offerA, B: offerB } = offers
  const summaryHeading = useRef<HTMLHeadingElement>(null)
  useEffect(() => saveCompareDrafts(offers), [offers])
  const [hasOfferInput, setHasOfferInput] = useState(Boolean(initialOffers || jobOffer))
  const completionTracked = useRef(false)
  const updateOffer = (slot: CompareSlot, offer: OfferDraft) => {
    setHasOfferInput(true)
    setOffers((previous) => ({ ...previous, [slot]: offer }))
  }
  const [benchmarkRevision, setBenchmarkRevision] = useState(0)
  const [taxProfileOpen, setTaxProfileOpen] = useState(false)
  const { profile, updateProfile } = useTaxProfile()
  const { rates, effectiveDate } = useExchangeRates()
  const t = translations[lang]
  const c = compareTranslations[lang]
  const estimate = (offer: OfferDraft) => estimateComparisonOffer(
    { ...offer, amount: Number(offer.amount), unbilledDays: Number(offer.unbilledDays) }, profile, rates,
  )
  const estimateA = estimate(offerA)
  const estimateB = estimate(offerB)
  const delta = estimateA && estimateB
    ? Math.round((estimateA.annualNet - estimateB.annualNet) * 100) / 100
    : null

  useEffect(() => {
    if (hasOfferInput && delta !== null && Number.isFinite(delta) && !completionTracked.current) {
      completionTracked.current = true
      trackComparisonEvent("comparison_completed")
    }
  }, [hasOfferInput, delta])

  return (
    <div className="flex min-h-screen flex-col bg-page text-content" lang={lang === "ua" ? "uk" : lang}>
      <div className="flex min-h-screen flex-col" data-dialog-background>
        <Header
          lang={lang}
          t={t}
          activePage="compare"
          onHome={() => window.location.assign("/")}
          onLanguageChange={changeLanguage}
        />
        <AppShell>
          <PageHero title={c.title} icon={compareIcon} tone="purple" />
          <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
            <div className="grid min-w-0 flex-1 basis-[24rem] gap-1.5">
              <PageIntro>{c.intro}</PageIntro>
              <div className="text-xs leading-5 text-text-secondary">
                <p>{t.taxRulesYear(CURRENT_TAX_YEAR)} · {effectiveDate ? `${t.nbpRates} · ${formatRateDate(effectiveDate, t.locale)}` : t.fallbackRates}</p>
                <p>{c.assumptions}</p>
              </div>
            </div>
            <div className="flex max-w-full flex-wrap items-center gap-x-2">
              <a href="#saved-comparisons" className="inline-flex min-h-12 items-center rounded-control px-4 text-sm font-semibold text-action hover:bg-primary-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                {savedComparisonsCopy[lang].title}
              </a>
              <Button variant="ghost" onClick={() => {
                setTaxProfileOpen(true)
                trackTaxProfileOpen()
              }}>
                {t.editTaxProfile}
              </Button>
            </div>
          </div>
          <section aria-labelledby="comparison-summary" className="grid gap-3 rounded-panel border border-border-subtle bg-surface p-4 shadow-panel tablet:p-6">
            <h2 ref={summaryHeading} id="comparison-summary" tabIndex={-1} className="text-sm font-semibold text-text-primary">{c.annualTakeHome}</h2>
            <dl className="grid grid-cols-2 gap-3">
              {[
                { title: c.offerA, contract: offerA.contract, result: estimateA },
                { title: c.offerB, contract: offerB.contract, result: estimateB },
              ].map(({ title, contract, result }) => (
                <div key={title} className={`min-w-0 rounded-card p-3 tablet:p-4 ${contract === "B2B" ? "bg-contract-b2b" : "bg-contract-uop"}`}>
                  <dt className="text-xs text-text-secondary">{title} · {contract}</dt>
                  <dd className="mt-1 break-words font-display text-base font-bold tabular-nums text-text-primary tablet:text-2xl">
                    {result ? fmt(result.annualNet, "PLN", 2, t.locale) : "—"}
                  </dd>
                </div>
              ))}
            </dl>
            <section aria-labelledby="annual-difference" aria-live="polite" className="rounded-card border border-border bg-surface-subtle px-4 py-3">
              <h3 id="annual-difference" className="text-sm font-medium text-text-primary">{c.difference}</h3>
              {delta === null ? (
                <p className="mt-1 text-sm text-text-secondary">{c.missing}</p>
              ) : (
                <>
                  <p className="mt-1 break-words font-display text-xl font-bold tabular-nums text-action">
                    {fmt(Math.abs(delta), "PLN", 2, t.locale)}
                  </p>
                  <p className="text-sm text-text-secondary">
                    {delta === 0 ? c.equal : c.higher(delta > 0 ? c.offerA : c.offerB)}
                  </p>
                </>
              )}
            </section>
          </section>
          <div className="grid gap-4 tablet:grid-cols-2">
            <CompareOfferCard title={c.offerA} offer={offerA} estimate={estimateA} onChange={(offer) => updateOffer("A", offer)} t={t} c={c} />
            <CompareOfferCard title={c.offerB} offer={offerB} estimate={estimateB} onChange={(offer) => updateOffer("B", offer)} t={t} c={c} />
          </div>
          <MarketBenchmark key={benchmarkRevision} offers={offers} lang={lang} />
          <SavedComparisons lang={lang} offers={offers} canSave={delta !== null} onOpen={(saved) => {
            setBenchmarkRevision(revision => revision + 1)
            setHasOfferInput(false)
            setOffers(saved)
            requestAnimationFrame(() => summaryHeading.current?.focus())
          }} />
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
