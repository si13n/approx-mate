# Market benchmarking — first reference

Compare includes an optional, local historical salary reference. Select a relevant benchmark for each offer: a historical occupational group, the national economy register survey or the separate regional register survey. Each selection is explicit and resets when a saved comparison is opened. No classification is inferred from vacancy text, and the benchmark does not change the tax estimate, saved offer format or analytics.

## Source and coverage

- Source: [Statistics Poland (GUS), Structure of wages and salaries by occupations for October 2024](https://stat.gov.pl/obszary-tematyczne/rynek-pracy/pracujacy-zatrudnieni-wynagrodzenia-koszty-pracy/struktura-wynagrodzen-wedlug-zawodow-za-pazdziernik-2024-r-,4,12.html), published 10 February 2026, consulted 17 December 2026.
- [Official bilingual PDF](https://stat.gov.pl/files/gfx/portalinformacyjny/pl/defaultaktualnosci/5474/4/12/1/analizy_i_raporty_statystycznne_struktura_wynagrodzen_wedlug_zawodow.pdf), printed pp. 11–12 (national median, mean and deciles), 22–23 (occupational means), 29–30 (occupational medians), 36–40 (methods).
- Survey sample: about 807,900 employees across about 33,000 entities with at least 10 employed persons. Full-time equivalents, national coverage, all seniority levels. Total gross earnings include additional remuneration components.
- [GUS reuse conditions](https://bip.stat.gov.pl/en/contact-with-the-office/reuse-of-public-sector-information/): source, creation/acquisition dates and processing are disclosed in the UI and here. GUS does not take responsibility for our calculations.

The 12 occupation-survey references in `src/lib/marketBenchmark.ts` are transcribed from the report's narrative: one national reference, six higher-median occupational groups and five lower-median groups. This is intentionally a limited catalogue, not a representative selection of all occupations. The detailed table workbook could not be retrieved in this environment. Missing group means and ranges are omitted. Only the national 10th/90th percentile interval is displayed.

## Separate national economy register survey — June 2026

[Statistics Poland, Distribution of wages and salaries in the national economy in June 2026](https://stat.gov.pl/en/topics/labour-market/working-employed-wages-and-salaries-cost-of-labour/distribution-of-wages-and-salaries-in-the-national-economy-in-june-2026,25,30.html), published 2 December 2026, consulted 17 December 2026. Directly verified on both the official Polish and English release pages: median PLN 7,574.76 nationally, PLN 4,806 at entities with 9 or fewer employed persons, and PLN 8,700 at entities with at least 1,000 employed persons. These are the two size extremes published in the release overview; no intermediate sizes are inferred.

The [GUS Statistical Atlas, p. 20](https://stat.gov.pl/files/gfx/portalinformacyjny/pl/defaultaktualnosci/5501/55/1/1/atlas_stat_polski_prac_w_gosp_nar.pdf#page=20) describes this as a register survey using ZUS and Ministry of Finance records, covering wages paid in a given month for employment/service relationships. Unlike the 2024 occupation survey, it includes small entities. It is not a measurement of current advertised offers, nor a role, city, seniority or B2B rate. No direct trend comparison is justified between these different populations. The full XLSX and release PDF were not retrievable in this environment, so means and deciles not verified against the primary release are omitted. Each reference has a visible period and population; both releases are linked separately. The values are snapshots, not automatically refreshed.

## Regional register survey — December 2025

[Statistical Office in Warsaw (GUS), Distribution of wages in the national economy in Mazowieckie in December 2025](https://warszawa.stat.gov.pl/opracowania-biezace/opracowania-sygnalne/praca-wynagrodzenie/rozklad-wynagrodzen-w-gospodarce-narodowej-w-wojewodztwie-mazowieckim-w-grudniu-2025-r-%2C13%2C2.html), published 12 August 2026, consulted 19 December 2026. Verified in the official release and PDF (pp. 1, 3–4).

| Employees' residence | Median gross PLN/month | Mean gross PLN/month |
|---|---:|---:|
| Mazowieckie voivodeship | 8,988.56 | 11,701.77 |
| Warsaw city | 10,810.00 | 14,205.76 |

The release uses administrative registers and groups employees by **residence**, not employer or workplace location. All roles and seniority levels are pooled; December earnings may differ from other months. The city reference is a broad historical comparison, not a local advertised-role or remote-work salary estimate. The two values have different geographic coverage and must not be added or used to infer missing percentiles. No verified regional range is available. Source: GUS; ApproxMate's percentage differences are its own calculations based on GUS data.

The October 2024 detailed workbook was retried via the new GUS publication portal on 19 December; the download returned HTTP 500 and the search tool could not retrieve its contents. No occupational distribution percentiles were added.

## Comparison rules

- Only a full-time UoP offer in PLN with a positive finite gross amount is comparable. B2B invoice earnings, net values and foreign-currency amounts have no comparable benchmark in this slice.
- Convert annual, daily and hourly inputs to a monthly gross equivalent using the existing Compare pay-period assumptions. GUS used a full-time basis for October's 23 working days; hourly/daily outcomes are indicative monthly equivalents.
- Percentage difference = (offer monthly gross / surveyed median − 1), rounded to a whole percent. This is a historical reference, without inflation adjustment, rank or competitive verdict.
- Do not infer city or seniority, interpolate percentiles, extrapolate B2B values or treat the mean as the upper end of a range.

Next: validate the full occupation distribution tables, then seek recent, reusable salary data by role, seniority, city and contract before adding Job X-Ray and negotiation guidance.
