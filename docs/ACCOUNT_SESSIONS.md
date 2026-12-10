# Optional account sessions

## Provider and storage

The first sign-in provider will be Google OpenID Connect. A direct integration gives ApproxMate one initial provider without a separate identity broker. Keep the protocol implementation behind a maintained Worker-compatible client such as `openid-client`. Use authorization code with PKCE (S256), a transaction-bound state and nonce, and an exact registered redirect URI. Verify the ID token with the provider's signing keys and the configured issuer, audience, expiry and nonce. Identify the account by verified issuer and subject. Limit the first version to the `openid` scope and keep Google tokens out of browser storage.

Cloudflare D1 will hold accounts and server-side sessions alongside the existing Worker. A relational key on issuer and subject supports account lookup, and the foreign key deletes sessions when their account is deleted. D1 recovery depends on the selected Workers plan. The production recovery period and deletion procedure must be verified and documented before storing private comparisons.

## Worker contract

- The optional `ACCOUNT_DB` binding should use the database with the migration in `migrations/0001_accounts.sql`. The existing production configuration has no account binding.
- `GET /api/account/session` reports `signed-in`, `signed-out` or `unavailable`. It sends no account identifier. With a binding and no valid session it reports `signed-out`.
- `POST /api/account/logout` accepts the app's exact origin. It revokes the presented session and clears the cookie, including when the session was already expired or absent. A storage error returns `503` so the user can retry logout.
- Account responses are private and marked `no-store`. The Worker stores the SHA-256 digest of an opaque 32-byte token encoded as unpadded base64url. Session expiry is an absolute Unix time in milliseconds.
- The app session cookie uses the `__Host-` prefix, `Secure`, `HttpOnly`, `SameSite=Lax` and `Path=/`. The OAuth callback will set its lifetime no later than the stored expiry.

## Before enabling sign-in

1. Register separate Google OAuth clients and D1 databases for development, preview and production. Bind only the corresponding database to each environment. Store OAuth client secrets in Worker secrets.
2. Implement the start and callback handlers with a short-lived, single-use transaction. Rotate the app session at sign-in. Verify failed callbacks, expired transactions, replay rejection and logout in staging.
3. Schedule expired-session cleanup before opening sign-in to the public. Use the resolved account ID for every private data request. Verify comparison read, write, export and deletion with two accounts before enabling any private comparison writes.

[Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect) · [OAuth security best practice](https://www.rfc-editor.org/rfc/rfc9700) · [openid-client](https://github.com/panva/openid-client) · [Cloudflare D1 bindings](https://developers.cloudflare.com/d1/worker-api/) · [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)
