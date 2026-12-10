# Optional account sessions

## Provider and storage

The first sign-in provider is Google OpenID Connect. A direct integration gives ApproxMate one initial provider without a separate identity broker. The Worker uses `openid-client` for authorization code with PKCE (S256) and verifies the signed ID token with Google's signing keys, issuer, audience, expiry and nonce. The callback uses an exact registered redirect URI. Identify the account by verified issuer and subject. Limit the first version to the `openid` scope and keep Google tokens out of browser storage.

Cloudflare D1 will hold accounts and server-side sessions alongside the existing Worker. A relational key on issuer and subject supports account lookup, and the foreign key deletes sessions when their account is deleted. D1 recovery depends on the selected Workers plan. The production recovery period and deletion procedure must be verified and documented before storing private comparisons.

## Worker contract

- The optional `ACCOUNT_DB` binding uses the database with both account migrations under `migrations/`. The existing production configuration has no account binding.
- `GET /api/account/session` reports `signed-in`, `signed-out` or `unavailable`. It sends no account identifier. With a binding and no valid session it reports `signed-out`.
- `POST /api/account/logout` accepts the app's exact origin. It revokes the presented session and clears the cookie, including when the session was already expired or absent. A storage error returns `503` so the user can retry logout.
- Account responses are private and marked `no-store`. The Worker stores the SHA-256 digest of an opaque 32-byte token encoded as unpadded base64url. Session expiry is an absolute Unix time in milliseconds.
- The app session cookie uses the `__Host-` prefix, `Secure`, `HttpOnly`, `SameSite=Lax` and `Path=/`. The session lasts seven days from sign-in.

## Google flow and staging

- `POST /api/account/google/start` requires the exact configured app origin. It creates a five-minute D1 transaction and redirects to Google with PKCE, state, nonce and the `openid` scope. A host-only cookie binds the transaction to the current browser.
- `GET /api/account/google/callback` requires the matching cookie and consumes the transaction in a single database statement before contacting Google. A verified identity creates or reuses an account and rotates the presented app session in one transaction. The browser returns to Compare with an opaque app cookie. Google tokens stay in the callback request.
- Both Google routes require `ACCOUNT_DB`, an exact HTTPS `ACCOUNT_ORIGIN` without a trailing slash, `GOOGLE_OAUTH_CLIENT_ID`, and `GOOGLE_OAUTH_CLIENT_SECRET`. Production has no account settings. Failed callbacks contain a generic status and do not echo provider responses.

To exercise real Google sign-in, create a separate staging OAuth web client and D1 database. Register the exact URI `<staging-origin>/api/account/google/callback`, apply both migrations, bind staging D1 and set the client secret through Worker secrets. Restrict staging access to test accounts and verify that telemetry excludes callback query strings and credential headers. Start sign-in with a same-origin form that posts to the start route. Test successful sign-in, denial, restart after expiry and logout on that host.

Before exposing sign-in publicly, add the localized sign-in entry and error recovery, rate-limit sign-in, and schedule expired-session cleanup. Verify account ownership with two accounts for comparison reads, writes, export and deletion before enabling cloud storage.

[Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect) · [OAuth security best practice](https://www.rfc-editor.org/rfc/rfc9700) · [openid-client](https://github.com/panva/openid-client) · [Cloudflare D1 bindings](https://developers.cloudflare.com/d1/worker-api/) · [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)
