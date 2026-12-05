# ApproxMate

Poland-focused salary calculator for comparing B2B and UoP compensation.

Production: [approxmate.me](https://approxmate.me)

## Current functionality

- Salary input as net or gross in PLN, USD, or EUR.
- Monthly, yearly, hourly, and daily periods with configurable paid days per month.
- B2B and UoP calculations using the supported 2026 ruleset.
- Editable tax profile: ryczałt rate, ZUS profile, KUP, and PPK.
- Dated NBP exchange rates, with a label when built-in rates are used.
- Annual take-home comparison for two B2B or UoP offers, with paid leave and unbilled B2B days.
- Recruiter message generator.
- EN, PL, and UA interfaces.
- Tax profile saved locally in the browser.

The `/job-xray` screen analyzes pasted descriptions and public HTTPS vacancy links from Pracuj.pl, Just Join IT, No Fluff Jobs, Lever, and Greenhouse. If a page requires sign-in, loads its description in JavaScript, or blocks the Worker, paste the vacancy description. The Worker checks redirect destinations and sends the extracted text, including relevant page metadata, to OpenAI. The sample can be opened independently.

Job X-Ray extracts requirements, duties, benefits and material conditions with source quotes. Offer Score uses a fixed five-category rubric for clarity, coverage and consistency. You can expand the score to inspect each category.

Use **Confirm compensation** to choose a quoted amount or enter one manually, then confirm currency, period, contract and amount type. Calculator accepts gross, invoice excluding VAT, or take-home amounts. Compare accepts gross or invoice amounts and keeps the other slot in the current browser tab. See [Job X-Ray #29](https://github.com/si13n/approx-mate/issues/29) for the roadmap.

### Job X-Ray configuration

Set `OPENAI_API_KEY` as a secret on the `approx-mate` Worker. For local Worker development, set it in an ignored `.dev.vars` file. The default model is `gpt-5.4-mini-2026-03-17`. Set `OPENAI_JOB_XRAY_MODEL` as a Worker variable to use a different model with Responses API Structured Outputs.

Vacancy text is sent to OpenAI when the user submits the form. Requests use `store: false`; ApproxMate does not cache analysis or include the input or analysis in its analytics. The Worker has an input cap, a provider deadline, and a per-client rate limit. The sample works without a key.

The regular test suite uses a mocked provider. Set `OPENAI_API_KEY` in the test process and run `JOB_XRAY_LIVE_EVAL=1 pnpm exec vitest run worker/jobAnalysis.eval.test.ts` to evaluate the model on synthetic English and Polish vacancies.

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
