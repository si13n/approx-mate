import { useState } from "react"
import { compareTranslations } from "../../i18n/compare"
import { marketBenchmarkCopy } from "../../i18n/marketBenchmark"
import { localeByLanguage } from "../../i18n/site"
import type { CompareDrafts, OfferDraft } from "../../lib/compareDrafts"
import { fmt } from "../../lib/formatting"
import { benchmarkMonthlyGross, benchmarkSource, differenceFromMedian, getBenchmark, benchmarkSourceKind, occupationBenchmarks, regionalBenchmarks, regionalBenchmarkSource, registerBenchmarks, registerBenchmarkSource, type BenchmarkGroup } from "../../lib/marketBenchmark"
import type { Lang } from "../../types"

function OfferBenchmark({ offer, title, lang }: { offer: OfferDraft; title: string; lang: Lang }) {
  const [group, setGroup] = useState<BenchmarkGroup | "">("")
  const copy = marketBenchmarkCopy[lang]
  const locale = localeByLanguage[lang]
  const monthly = benchmarkMonthlyGross(offer)
  const benchmark = group ? getBenchmark(group) : undefined
  const sourceKind = group ? benchmarkSourceKind(group) : "occupation"
  const titleBySource = { register: copy.registerTitle, regional: copy.regionalTitle, occupation: copy.occupationTitle }
  const scopeBySource = { register: copy.registerScope, regional: copy.regionalScope, occupation: copy.scope }
  const format = (value: number) => fmt(value, "PLN", 2, locale)
  const supported = offer.contract === "UoP" && offer.currency === "PLN"
  return (
    <section aria-label={`${copy.title} · ${title}`} className="min-w-0 rounded-card border border-border-subtle bg-surface-subtle p-4">
      <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
      {!supported ? <p className="mt-2 text-sm text-text-secondary">{copy.unsupported}</p> : (
        <>
          <label className="mt-3 grid min-w-0 gap-1.5 text-sm font-medium">
            {copy.choose}
            <select className="min-h-12 w-full min-w-0 rounded-control border border-text-secondary bg-surface px-3 text-sm focus-visible:outline-2 focus-visible:outline-primary"
              value={group} onChange={event => setGroup(event.target.value as BenchmarkGroup | "")}>
              <option value="">{copy.placeholder}</option>
              {([[copy.registerTitle, registerBenchmarks], [copy.regionalTitle, regionalBenchmarks], [copy.occupationTitle, occupationBenchmarks]] as const).map(([label, entries]) => (
                <optgroup key={label} label={label}>
                  {Object.keys(entries).map(key => <option key={key} value={key}>{copy.groups[key as BenchmarkGroup]}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          {monthly === undefined && <p className="mt-2 text-sm text-text-secondary">{copy.missing}</p>}
          {benchmark && group && (
            <>
              <div className="mt-3 break-words text-xs font-semibold text-text-secondary">{titleBySource[sourceKind]}<span className="block tablet:hidden">{copy.groups[group]}</span></div>
              <p className="mt-2 text-xs text-text-secondary">{scopeBySource[sourceKind]}</p>
              <dl className="mt-4 grid gap-2 text-sm" aria-live="polite">
                {monthly !== undefined && <div><dt className="text-text-secondary">{copy.gross}</dt><dd className="font-semibold tabular-nums">{format(monthly)}</dd></div>}
                <div><dt className="text-text-secondary">{copy.median}</dt><dd className="font-display text-xl font-bold tabular-nums">{format(benchmark.median)}</dd></div>
                {benchmark.mean !== undefined && <div><dt className="text-text-secondary">{copy.mean}</dt><dd className="font-semibold tabular-nums">{format(benchmark.mean)}</dd></div>}
                {benchmark.central80 && (
                  <div><dt className="text-text-secondary">{copy.central80}</dt><dd className="tabular-nums">{format(benchmark.central80[0])} – {format(benchmark.central80[1])}</dd></div>
                )}
                {monthly !== undefined && (
                  <div className="border-t border-border-subtle pt-2">
                    <dt className="text-text-secondary">{copy.difference}</dt>
                    <dd className="font-semibold tabular-nums">{new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0, signDisplay: "exceptZero" }).format(differenceFromMedian(monthly, benchmark))}</dd>
                  </div>
                )}
              </dl>
              {!benchmark.central80 && <p className="mt-2 text-xs text-text-secondary">{copy.noRange}</p>}
            </>
          )}
        </>
      )}
    </section>
  )
}

export function MarketBenchmark({ offers, lang }: { offers: CompareDrafts; lang: Lang }) {
  const copy = marketBenchmarkCopy[lang]
  const compare = compareTranslations[lang]
  return (
    <details className="min-w-0 rounded-panel border border-border-subtle bg-surface p-4 shadow-panel tablet:p-6">
      <summary className="min-h-12 cursor-pointer rounded-control py-2 font-display text-lg font-semibold text-text-primary focus-visible:outline-2 focus-visible:outline-primary">{copy.title}</summary>
      <p className="mt-2 text-sm text-text-secondary">{copy.intro}</p>
      <div className="mt-4 grid gap-3 tablet:grid-cols-2">
        <OfferBenchmark offer={offers.A} title={compare.offerA} lang={lang} />
        <OfferBenchmark offer={offers.B} title={compare.offerB} lang={lang} />
      </div>
      <p className="mt-3 text-xs text-text-secondary">{copy.normalization}</p>
      <a className="mt-3 inline-flex min-h-12 items-center text-sm font-medium text-action underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-primary" href={benchmarkSource.url} target="_blank" rel="noreferrer">{copy.occupationTitle} · {copy.source}</a>
      <a className="block min-h-12 content-center text-sm font-medium text-action underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-primary" href={registerBenchmarkSource.url} target="_blank" rel="noreferrer">{copy.registerTitle} · {copy.registerSource}</a>
      <a className="block min-h-12 content-center text-sm font-medium text-action underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-primary" href={regionalBenchmarkSource.url} target="_blank" rel="noreferrer">{copy.regionalTitle} · {copy.regionalSource}</a>
      <p className="text-xs text-text-secondary">{copy.methodology}</p>
    </details>
  )
}
