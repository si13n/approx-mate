# Saved comparison data

## Browser storage, export and import

Compare keeps the current draft in session storage. Saving creates a separate snapshot in local storage. Saved comparisons stay available in the same browser until the user deletes them or browser storage is cleared. Opening a snapshot recalculates pay with the active tax rules, tax profile and exchange rates.

**Download JSON** creates `approxmate-comparisons.json` in the browser. The file contains salary and rate inputs. Downloaded copies remain on the user's device until removed there.

- The root has `version: 1` and a `comparisons` array in newest-first order.
- Each entry has `id`, `savedAt` (Unix milliseconds), `offers.A`, `offers.B` and an optional `name` for older snapshots.
- Each offer contains the input amount, currency, period, contract, paid days per month, paid leave and unbilled days.
- The export covers saved snapshots. Drafts, tax profiles, computed estimates, vacancy analyses, CVs and removed fields from older snapshots stay outside the file. The export sends no network request.

**Import JSON** previews the number of entries to add and the number of duplicate IDs before writing to this browser. It accepts version 1 files up to 10 MB with two valid offers per entry. An invalid entry stops the file at preview. Confirming adds new IDs only, with no changes to the current draft or existing snapshots. If storage fills during a write, entries already added remain available and a retry skips them. Import does not send the file or its contents over the network.

## Proposed private sync

The first synced entity will be the same comparison snapshot. The Calculator, Compare and Job X-Ray remain available to anonymous visitors. The account work covers identity and private comparison history. Other personal data and modules can be evaluated separately.

| Area | Acceptance criteria for private sync |
| --- | --- |
| Identity | Use a maintained OpenID Connect integration. Identify an account by the verified issuer and subject. The Worker uses an expiring session cookie with `Secure`, `HttpOnly` and explicit `SameSite`. Expiry and sign-out revoke access. See the [Google OpenID Connect decision and session contract](./ACCOUNT_SESSIONS.md). |
| Ownership | Derive the owner from the authenticated session on every request. Scope list, read, write, export and delete to that account and protect state-changing requests against CSRF. Assert ownership and cache isolation with two accounts in integration tests. |
| Import | Signing in leaves browser entries local. Offer an explicit import step that previews the number of comparisons and names the destination account. Validate the snapshot shape and version, preserve local entries on failure and make retries idempotent per account and source ID. Cross-device settings and drafts stay local. |
| Retention and deletion | Keep synced comparisons until the user deletes a comparison or the account. Account deletion revokes sessions and removes all owned comparisons from active storage. Verify that a later restore cannot republish deleted records. |
| Export | Offer an authenticated export of that account's comparisons using the same versioned snapshot format. Check that session identifiers, other accounts' data and analytics are excluded. |
| Backups and rollout | Cloudflare D1 is the selected storage. Its point-in-time recovery window depends on the Workers plan. Verify the enabled plan, document the exact recovery period, rehearse deletion and restore, and publish the user-facing retention terms before enabling cloud writes. |

The internal D1 store defines a comparison by its account and source ID. It validates a version 1 entry using the same parser as browser import, allows up to 4 KiB of serialized snapshot data per row and preserves the first successful write on retry. Reads and deletes use the account key, and deleting an account cascades to its comparisons in active storage. The migration is additive.

The read API requires both `ACCOUNT_DB` and `ACCOUNT_COMPARISONS_READ=1`. Its owner always comes from the current app session. `GET /api/account/comparisons` returns up to 20 newest snapshots and a nullable `nextCursor`. Pass that value as `cursor` to continue. `GET /api/account/comparisons?id=<id>` returns one owned snapshot. Missing and other-account snapshots both return 404. Responses use `Cache-Control: private, no-store`. Keep the flag unset unless the target database has the account comparison migration and is intended for private comparison reads.

`GET /api/account/comparisons/export` uses the same flag, session and no-store policy. It downloads up to 100 owned snapshots in an importable version 1 JSON file. An account with no comparisons receives a file with an empty comparison list. When more snapshots remain, follow the relative `Link` target with `rel="next"` to fetch the next file. Each file can be imported separately. The API reads the current data on each request. Keep saved comparisons unchanged while fetching all pages for a consistent backup.

Complete staging session checks and verify reads and export there. Verify deletion and recovery before enabling cloud writes. Keep credentials and database bindings separate across development, preview and production.

References: [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) and [Cloudflare D1 backups](https://developers.cloudflare.com/d1/reference/time-travel/).
