# Optional account sessions

## Provider and storage

The first sign-in provider is Google OpenID Connect. A direct integration gives ApproxMate one initial provider without a separate identity broker. The Worker uses `openid-client` for authorization code with PKCE (S256) and verifies the signed ID token with Google's signing keys, issuer, audience, expiry and nonce. The callback uses an exact registered redirect URI. Identify the account by verified issuer and subject. Limit the first version to the `openid` scope and keep Google tokens out of browser storage.

Cloudflare D1 will hold accounts and server-side sessions alongside the existing Worker. A relational key on issuer and subject supports account lookup, and the foreign key deletes sessions when their account is deleted. D1 recovery depends on the selected Workers plan. The production recovery period and deletion procedure must be verified and documented before storing private comparisons.

## Worker contract

- The optional `ACCOUNT_DB` binding uses the database with the account migrations under `migrations/`. The existing production configuration has no account binding.
- `GET /api/account/session` reports `signed-in`, `signed-out` or `unavailable`. It sends no account identifier. With a binding and no valid session it reports `signed-out`.
- `POST /api/account/logout` accepts the app's exact origin. It revokes the presented session and clears the cookie, including when the session was already expired or absent. A storage error returns `503` so the user can retry logout.
- Account responses are private and marked `no-store`. The Worker stores the SHA-256 digest of an opaque 32-byte token encoded as unpadded base64url. Session expiry is an absolute Unix time in milliseconds.
- The app session cookie uses the `__Host-` prefix, `Secure`, `HttpOnly`, `SameSite=Lax` and `Path=/`. The session lasts seven days from sign-in.

## Google flow and staging

- `POST /api/account/google/start` requires the exact configured app origin. It creates a five-minute D1 transaction and redirects to Google with PKCE, state, nonce and the `openid` scope. A host-only cookie binds the transaction to the current browser.
- `GET /api/account/google/callback` requires the matching cookie and consumes the transaction in a single database statement before contacting Google. A verified identity creates or reuses an account and rotates the presented app session in one transaction. The browser returns to Compare with an opaque app cookie. Google tokens stay in the callback request.
- Both Google routes require `ACCOUNT_DB`, an exact HTTPS `ACCOUNT_ORIGIN` without a trailing slash, `GOOGLE_OAUTH_CLIENT_ID`, and `GOOGLE_OAUTH_CLIENT_SECRET`. Production has no account settings. Failed callbacks contain a generic status and do not echo provider responses.

The gated single-comparison DELETE route also requires the exact configured HTTPS app origin and a matching Origin header on the request. It is not enabled by read access alone; see [saved comparison data](./SAVED_COMPARISONS.md#recovery-gate-not-yet-verified-on-remote-d1) for the contract and recovery gate.

The staging Worker and D1 binding are defined in [wrangler.staging.jsonc](../wrangler.staging.jsonc). It serves an account smoke page at `/` and at the callback destination `/compare`, without loading production assets or analytics. Keep Cloudflare Access on for all traffic and leave request logs and traces disabled before connecting Google.

Apply D1 migrations with `pnpm exec wrangler d1 migrations apply ACCOUNT_DB --remote --config wrangler.staging.jsonc`. Deploy only the staging Worker with `pnpm exec wrangler deploy --config wrangler.staging.jsonc`. Its exact Google Web application redirect URI is `https://approx-mate-staging.sergeydomin.workers.dev/api/account/google/callback`. Configure the client ID and secret in the staging Worker's runtime settings. Use a Worker secret for the client secret.

Confirm an unauthenticated visitor meets Cloudflare Access. In an authorized browser, check for `signed-out`, sign in on the smoke page, confirm the browser returns to `/compare` and check for `signed-in`. Test denial and repeat callback rejection on staging. Manual real OAuth transaction expiry testing was removed from the roadmap by the owner; automated expiry checks and the five-minute expiry enforcement remain. Only the original valid transaction should create a session. Logout must return `signed-out`, and a fresh session check must agree. Record outcomes without retaining real callback URLs, cookies or credential headers.

## Gated account deletion

`DELETE /api/account` is a separate, disabled-by-default operation. It requires `ACCOUNT_DB`, an independent `ACCOUNT_DELETE=1` opt-in, an exact configured HTTPS app origin matching the request URL and Origin header, and the explicit request header `X-ApproxMate-Confirm: delete-account`. No body, query parameters, or caller-selected account identity are accepted.

A recently issued app session (less than five minutes old) is required. The server derives this from the immutable seven-day expiry assigned only after successful Google sign-in. If sessions later become renewable or have variable lifetimes, persist an explicit authentication timestamp instead. This is a recent **app** sign-in requirement, not proof of a new Google password/MFA challenge; evaluate stronger reauthentication before public deletion. Stale active sessions get `403 reauth-required`; absent, revoked and expired sessions get `401 signed-out`.

One SQL DELETE statement checks the current session token hash and freshness in its predicate and deletes the owned account. Existing D1 foreign keys cascade to all its app sessions and owned comparisons, including expired session rows. Success returns `200 {"status":"deleted"}` and clears the app session and current OAuth browser binding cookies. A database failure returns 503 without clearing either cookie. All responses are private and no-store.

This does not delete the user's Google account, end their Google or Cloudflare Access sessions, erase local browser data/downloads, or remove records from D1 recovery history. Signing in again creates a new empty ApproxMate account; independent pending sign-ins are not account-bound and can create a new account. No account-delete UI is exposed. Keep the flag unset until explicit confirmation UX, stronger reauthentication evaluation and isolated remote recovery reconciliation have been verified. The [local recovery rehearsal](./ACCOUNT_RECOVERY.md) uses synthetic SQLite backups and does not establish remote recovery safety.

Before exposing sign-in publicly, add the localized sign-in entry and error recovery, rate-limit sign-in, and schedule expired-session cleanup. Verify account ownership with two accounts for comparison reads, writes, export and deletion before enabling cloud storage.

[Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect) · [OAuth security best practice](https://www.rfc-editor.org/rfc/rfc9700) · [openid-client](https://github.com/panva/openid-client) · [Cloudflare D1 bindings](https://developers.cloudflare.com/d1/worker-api/) · [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) · [D1 foreign keys](https://developers.cloudflare.com/d1/sql-api/foreign-keys/) · [OWASP authentication guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
