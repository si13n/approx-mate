# ApproxMate

Poland-focused salary calculator for comparing B2B and UoP compensation.

Production: [approxmate.me](https://approxmate.me)

## Current functionality

- Salary input as net or gross in PLN, USD, or EUR.
- Monthly, yearly, hourly, and daily periods with configurable paid days per month.
- B2B and UoP calculations using the supported 2026 ruleset.
- Editable tax profile: ryczałt rate, ZUS profile, KUP, and PPK.
- Dated NBP exchange rates, with a label when built-in rates are used.
- Annual take-home comparison for two B2B or UoP offers, with paid leave and unbilled B2B days. Calculator’s **Compare B2B and UoP** transfers both current estimates to the two editable Compare slots without putting salary values in the URL. Saved comparisons are not replaced.
- Optional [historical market benchmarks](./docs/MARKET_BENCHMARKS.md) for UoP offers in PLN, using verified Statistics Poland occupation survey (October 2024) and national economy register figures (June 2026).
- Comparisons can be saved in one click, reopened, and deleted in the same browser. New entries are labelled with the two offer amounts, currencies, and pay periods. Reopened estimates use the current tax profile, rules and exchange rates. Download the saved offer inputs as JSON or import a previous ApproxMate export from Saved comparisons. See [Saved comparison data](./docs/SAVED_COMPARISONS.md) for the file format and planned private sync.
- Recruiter message generator.
- EN, PL, and UA interfaces.
- Tax profile saved locally in the browser.

The `/job-xray` screen analyzes pasted descriptions and public HTTPS vacancy links from Pracuj.pl, Just Join IT, No Fluff Jobs, Lever, and Greenhouse. If a site restricts automated access or a listing has expired, Job X-Ray explains what happened and offers to open the original link or paste the vacancy text. The Worker checks redirect destinations and sends the extracted text, including relevant page metadata, to OpenAI. The sample can be opened independently.

Job X-Ray extracts requirements, duties, benefits and material conditions with source quotes. Offer Score uses a fixed five-category rubric for clarity, coverage and consistency. You can expand the score to inspect each category.

**Check my fit** compares a pasted CV with extracted required and preferred qualifications. The Worker uses the same model configuration and rate limit as Job X-Ray. It sends only the CV text and requirement excerpts to OpenAI and verifies returned CV quotes before displaying them. CV inputs and matches stay out of ApproxMate storage and analytics. See [CV Match #19](https://github.com/si13n/approx-mate/issues/19).

Select **Use salary** in the Compensation card to choose a quoted amount or enter one manually, then confirm currency, period, contract and amount type. Calculator accepts gross, invoice excluding VAT, or take-home amounts. Compare accepts gross or invoice amounts and keeps the other slot in the current browser tab. See [Job X-Ray #29](https://github.com/si13n/approx-mate/issues/29) for the roadmap.

### Job X-Ray configuration

Set `OPENAI_API_KEY` as a secret on the `approx-mate` Worker. For local Worker development, set it in an ignored `.dev.vars` file. The default model is `gpt-5.4-mini-2026-03-17`. Set `OPENAI_JOB_XRAY_MODEL` as a Worker variable to use a different model with Responses API Structured Outputs.

Vacancy text is sent to OpenAI when the user submits the form. Requests use `store: false`; ApproxMate does not cache analysis or include the input or analysis in its analytics. The Worker has an input cap, a provider deadline, and a per-client rate limit. The sample works without a key.

The regular test suite uses a mocked provider. Run the opt-in [Job X-Ray evaluation](./docs/JOB_XRAY_EVALUATION.md) to measure the live system on a labelled English and Polish dataset.

## Development

```bash
pnpm install
pnpm dev              # http://localhost:5173
pnpm cf:dev           # local Worker at http://localhost:8787
```

Checks:

```bash
pnpm test:run
pnpm type-check
pnpm build
```

Deploy to Cloudflare Workers with `pnpm deploy`.

## Tax model

Monthly values are annual estimates divided by twelve. The live calculator uses 2026 rules. See [Polish tax estimates](./docs/TAX_RULES_POLAND.md) for assumptions and 2027 readiness.

## Analytics

The currently tracked GA4 events are documented in [GA4 Events](./docs/GA_EVENTS.md). Entered salary amounts and calculated results are not sent to analytics; quick-scenario events contain the selected preset label.

## License

MIT
