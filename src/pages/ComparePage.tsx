import compareIcon from "../assets/job-xray/compare.svg"
import { useEffect, useState } from "react"
import { AppShell } from "../components/AppShell"
import { Footer } from "../components/Footer"
import { Header } from "../components/Header"
import { CompareOfferCard } from "../components/compare/CompareOfferCard"
import { TaxProfileModal } from "../components/tax-profile/TaxProfileModal"
import { Button } from "../components/ui/Button"
import { CURRENT_TAX_YEAR } from "../config/tax"
import { compareTranslations } from "../i18n/compare"
import { translations } from "../i18n/translations"
import { trackLanguageChanged, trackTaxProfileOpen } from "../lib/analytics"
import { emptyOffer, loadCompareDrafts, saveCompareDrafts, type OfferDraft } from "../lib/compareDrafts"
import { estimateComparisonOffer, type OfferCompensation } from "../lib/compareOffers"
import { formatRateDate, useExchangeRates } from "../lib/exchangeRates"
import { fmt } from "../lib/formatting"
import type { CompareSlot, ConfirmedJobOffer } from "../lib/jobOfferHandoff"
import { useTaxProfile } from "../lib/useTaxProfile"
import type { Lang } from "../types"

const locales = { en: "en-US", pl: "pl-PL", ua: "uk-UA" }

export function ComparePage({ initialOffer, jobOffer }: {
  initialOffer?: OfferCompensation
  jobOffer?: { offer: ConfirmedJobOffer; slot: CompareSlot }
}) {
  const [lang, setLang] = useState<Lang>(jobOffer?.offer.lang ?? "en")
  const [offers, setOffers] = useState(() => {
    const drafts = loadCompareDrafts()
    const incoming = jobOffer?.offer ?? initialOffer
    if (incoming) {
      const { amount, contract, currency, period, paidDaysPerMonth } = incoming
      drafts[jobOffer?.slot ?? "A"] = {
        ...emptyOffer(contract), amount: String(amount), currency, period, paidDaysPerMonth,
      }
    }
    return drafts
  })
  const { A: offerA, B: offerB } = offers
  useEffect(() => saveCompareDrafts(offers), [offers])
  const updateOffer = (slot: CompareSlot, offer: OfferDraft) => setOffers((previous) => ({ ...previous, [slot]: offer }))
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

  return (
    <div className="flex min-h-screen flex-col bg-page text-content" lang={lang === "ua" ? "uk" : lang}>
      <div className="flex min-h-screen flex-col" data-dialog-background>
        <Header
          lang={lang}
          t={t}
          activePage="compare"
          onHome={() => window.location.assign("/")}
          onLanguageChange={(next) => {
            setLang(next)
            trackLanguageChanged(next)
          }}
        />
        <AppShell>
          <main className="grid w-full min-w-0 gap-6 desktop:px-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-contract-b2b">
                  <img src={compareIcon} width="24" height="24" alt="" />
                </span>
                <div>
                  <h1 className="font-display text-3xl font-bold tracking-tight text-text-primary desktop:text-4xl">{c.title}</h1>
                  <p className="mt-2 text-sm text-text-secondary">{c.intro}</p>
                </div>
              </div>
              <Button variant="ghost" onClick={() => {
                setTaxProfileOpen(true)
                trackTaxProfileOpen()
              }}>
                {t.editTaxProfile}
              </Button>
            </div>
            <div className="text-xs leading-5 text-text-secondary">
              <p>{t.taxRulesYear(CURRENT_TAX_YEAR)} · {effectiveDate ? `${t.nbpRates} · ${formatRateDate(effectiveDate, locales[lang])}` : t.fallbackRates}</p>
              <p>{c.assumptions}</p>
            </div>
            <section aria-labelledby="comparison-summary" className="grid gap-3 rounded-panel border border-border-subtle bg-surface p-4 shadow-panel tablet:p-6">
              <h2 id="comparison-summary" className="text-sm font-semibold text-text-primary">{c.annualTakeHome}</h2>
              <dl className="grid grid-cols-2 gap-3">
                {[
                  { title: c.offerA, contract: offerA.contract, result: estimateA },
                  { title: c.offerB, contract: offerB.contract, result: estimateB },
                ].map(({ title, contract, result }) => (
                  <div key={title} className={`min-w-0 rounded-card p-3 tablet:p-4 ${contract === "B2B" ? "bg-contract-b2b" : "bg-contract-uop"}`}>
                    <dt className="text-xs text-text-secondary">{title} · {contract}</dt>
                    <dd className="mt-1 break-words font-display text-base font-bold tabular-nums text-text-primary tablet:text-2xl">
                      {result ? fmt(result.annualNet, "PLN", 2) : "—"}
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
                      {fmt(Math.abs(delta), "PLN", 2)}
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
          </main>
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
