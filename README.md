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

The `/job-xray` screen always displays a responsive, static preview of the Figma design with fixed example data. The input does not analyze vacancies, and the preview actions are inactive; no analysis API is called.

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
