# ApproxMate

Open-source, Poland-focused job and compensation decision platform. ApproxMate helps candidates estimate B2B and UoP take-home pay, compare offers, understand job descriptions and assess CV fit before making career decisions.

Production: [approxmate.me](https://approxmate.me) · [Roadmap](https://github.com/si13n/approx-mate/issues/15) · [About the project](https://approxmate.me/about)

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript 5, Vite 8, Tailwind CSS 4 and custom CSS; responsive single-page application with EN, PL and UA localization |
| Browser capabilities | Web Storage (localStorage for saved comparisons and preferences, sessionStorage for current drafts and handoffs), Canvas API for downloadable PNG share cards, JSON import/export |
| Backend and hosting | Cloudflare Workers (TypeScript / workerd), Workers Static Assets, Wrangler 4, Workers Rate Limiting API |
| AI | OpenAI Responses API with Structured Outputs, used for Job X-Ray and CV Match; deterministic TypeScript rules handle compensation and Offer Score |
| Data | National Bank of Poland (NBP) exchange rates, versioned Polish tax rules and verified historical Statistics Poland (GUS) salary references |
| Identity and persistence | Google OpenID Connect via openid-client 6, Cloudflare D1 (SQL / SQLite); optional account infrastructure, currently gated and verified in isolated staging. Public production workflows remain anonymous; saved comparisons stay browser-local. |
| Analytics | Google Analytics 4 (GA4), with documented privacy-safe product events |
| Development and QA | Node.js 22 in CI, pnpm, TypeScript compiler, Vitest 2, Playwright (Chromium), GitHub Actions; local SQLite integration tests and Wrangler local Worker / dry-run checks |
| Version control and delivery | Git, GitHub Issues and pull requests, GitHub Actions verification, Cloudflare Workers deployment |

Library version numbers describe the major versions declared in [package.json](./package.json); exact dependency resolution is in [pnpm-lock.yaml](./pnpm-lock.yaml).

## Architecture

ApproxMate is a modular monolith: the React frontend and Worker API share TypeScript domain models in a single repository. Tax calculations and core comparison logic run deterministically in the browser. The Worker serves the built application, retrieves exchange rates, validates vacancy sources, calls OpenAI and hosts gated account APIs. No account is required for public calculations or job analysis.

| Path | Responsibility |
| --- | --- |
| `src/pages/`, `src/components/` | Pages, reusable UI and responsive interaction |
| `src/lib/`, `src/config/` | Compensation engine, comparisons, job artifacts, benchmarks and tax configuration |
| `src/i18n/` | English, Polish and Ukrainian UI copy |
| `worker/` | Worker HTTP routes, AI integration, exchange rates and account services |
| `migrations/` | D1 account and comparison schema |
| `e2e/`, `eval/` | Browser regression tests and labelled Job X-Ray evaluation |
| `docs/` | Calculation methodology, account privacy/recovery, benchmarks and analytics documentation |

## How the project is developed

ApproxMate is an MIT-licensed experiment in an autonomous software factory. Scheduled AI-assisted development cycles work through the public roadmap: clarify the next issue, plan and implement a small change, verify it, open a pull request, and merge only after successful checks. The human owner sets the product direction, architecture and design, prioritizes the roadmap and reviews feedback and defects. See [the project description](https://approxmate.me/about) and [the public roadmap](https://github.com/si13n/approx-mate/issues/15).

## Current functionality

- Salary input as net or gross in PLN, USD, or EUR.
- Monthly, yearly, hourly, and daily periods with configurable paid days per month.
- B2B and UoP calculations using the supported 2026 ruleset.
- Editable tax profile: ryczałt rate, ZUS profile, KUP, and PPK.
- Dated NBP exchange rates, with a label when built-in rates are used.
- Annual take-home comparison for two B2B or UoP offers, with paid leave and unbilled B2B days. Calculator’s **Compare B2B and UoP** transfers both current estimates to the two editable Compare slots without putting salary values in the URL. Saved comparisons are not replaced.
- Optional [historical market benchmarks](./docs/MARKET_BENCHMARKS.md) for UoP offers in PLN, using verified Statistics Poland occupation survey (October 2024) and national economy register figures (June 2026).
- Comparisons can be saved in one click, reopened, and deleted in the same browser. New entries are labelled with the two offer amounts, currencies, and pay periods. Reopened estimates use the current tax profile, rules and exchange rates. Download the saved offer inputs as JSON or import a previous ApproxMate export from Saved comparisons. See [Saved comparison data](./docs/SAVED_COMPARISONS.md) for the file format and planned private sync.
- Recruiter message generator, editable clarification and negotiation replies, and privacy-safe Job X-Ray PNG share cards.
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

Use Node.js 22 (the GitHub Actions version), with pnpm enabled through Corepack or installed separately.

```bash
pnpm install
pnpm dev              # http://localhost:5173
pnpm cf:dev           # local Worker at http://localhost:8787
```

Checks:

```bash
pnpm type-check       # TypeScript
pnpm test:run         # Vitest
pnpm build            # production bundle
pnpm exec playwright install chromium
pnpm test:e2e         # Playwright against the local Worker
pnpm cf:dry-run       # Worker deployment validation, without deploying
```

Deploy to Cloudflare Workers with `pnpm deploy` when you have the appropriate deployment access. For the isolated account environment, follow the [staging and account configuration](./docs/ACCOUNT_SESSIONS.md); do not attach the staging database or enable private account flags on production. [Recovery rehearsal](./docs/ACCOUNT_RECOVERY.md) documents the remaining rollout gates.

## Tax model

Monthly values are annual estimates divided by twelve. The live calculator uses 2026 rules. See [Polish tax estimates](./docs/TAX_RULES_POLAND.md) for assumptions and 2027 readiness.

## Analytics

The currently tracked GA4 events are documented in [GA4 Events](./docs/GA_EVENTS.md). Entered salary amounts and calculated results are not sent to analytics; quick-scenario events contain the selected preset label.

## License

MIT
