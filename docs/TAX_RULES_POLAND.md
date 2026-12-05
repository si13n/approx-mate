# Polish tax estimates

The live calculator uses 2026 rules. Monthly results are annual estimates divided by twelve. For a daily rate, each modelled month uses the same number of paid days selected by the user. The hourly equivalents use 160 hours per month. These estimates do not model payroll slips or tax returns.

## What is modelled

### B2B

- One invoice revenue amount, excluding VAT.
- One selected ryczałt rate: 8.5%, 12%, 14%, 15%, or 17%; the default is 12%.
- Selected ZUS profile: Ulga na start, preferential, or full ZUS.
- Social insurance and FP/FS are treated separately; FP/FS is a cash cost, not a tax deduction.
- Health contribution is selected from annual revenue tiers. Half of health contributions is deductible from ryczałt revenue.

### UoP

- PIT brackets of 12% and 32%, with a PLN 3,600 annual tax reduction.
- Employee pension, disability, and sickness contributions.
- 9% health contribution.
- KUP of PLN 250 or PLN 300 per month.
- Employee PPK of 2% and employer PPK of 1.5%.
- Annual social-contribution base cap of PLN 282,600.

## Important limitations

- The calculator assumes constant income and a selected profile for the year.
- Scenario APIs accept twelve chronological months and can mark months inactive.
- Annual PIT is calculated from the complete year; monthly payroll rounding and payment advances are not modelled.
- VAT, mixed ryczałt rates, special reliefs, Mały ZUS Plus, ZUS holidays, age exemptions, and simultaneous employment/business are not modelled.
- B2B health calculations provision the final annual tier for active months; later settlement timing is not modelled.

## Offer comparison

Both offers use the same tax profile, tax year, and exchange rates. The comparison converts each offer to PLN and annualizes it before computing taxes and contributions.

- B2B amounts exclude VAT. Unbilled days reduce annual revenue proportionally to the assumed working days. The estimate spreads the adjusted revenue over 12 active months and includes contributions even when invoices total zero.
- Paid leave is recorded separately and is assumed to be covered by the original amount. Exclude any unpaid days already reflected in the offered amount when entering unbilled days.
- The model uses 240 days per year for hourly, monthly, and yearly offers. Daily offers use their selected days per month multiplied by 12. Hourly offers use 160 hours per month.

## Source code

- Active rules: `src/config/tax/2026.ts`
- Staged rules: `src/config/tax/2027.ts`
- Rules registry: `src/config/tax/index.ts`
- Calculation engine: `src/lib/tax/` and `src/lib/taxCalculations.ts`
- Reference fixtures: `src/lib/tax/fixtures/2026.json`

## 2027 readiness

The staged configuration uses the published forecast pay of PLN 10,033, minimum wage of PLN 4,950, and annual pension and disability contribution ceiling of PLN 300,990. Its contribution amounts apply the ZUS percentages for the minimum bases, with the standard 1.67% accident rate already modelled in 2026. The proposed PIT scale in Sejm print 3293 was vetoed.

To activate 2027, verify the final ryczałt health amounts against the GUS Q4 2026 publication and ZUS guidance, fill in all three tiers, check the applicable PIT and contribution rules, and add reference fixtures before changing the default year. Until then, the calculator rejects requests for 2027 calculations.

- [2027 ZUS ceiling and forecast pay](https://eli.gov.pl/eli/MP/2026/1098/ogl)
- [2027 minimum wage](https://eli.gov.pl/eli/DU/2026/1213/ogl)
- [PIT reform legislative status](https://api.sejm.gov.pl/sejm/term10/processes/3293)
- [ZUS ryczałt health contribution methodology](https://www.zus.pl/baza-wiedzy/skladki-wskazniki-odsetki/skladki/wysokosc-skladek-na-ubezpieczenia-spoleczne)

## Official sources

- [PIT rates and ryczałt](https://www.podatki.gov.pl/podatki-firmowe/pit/stawki-i-limity)
- [ZUS contributions](https://www.zus.pl/firmy/rozliczenia-z-zus/skladki-na-ubezpieczenia)
- [Employee income and KUP](https://www.podatki.gov.pl/podatki-osobiste/pit/informacje-podstawowe/co-jest-opodatkowane/dochody-z-pracy)
- [Employee health contribution](https://www.zus.pl/pracujacy/ubezpieczenie-zdrowotne-w-polsce/podstawa-wymiaru-skladek-na-ubezpieczenie-zdrowotne)
