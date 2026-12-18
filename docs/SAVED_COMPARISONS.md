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

The single-snapshot deletion API is implemented but disabled by default. `DELETE /api/account/comparisons?id=<id>` requires the existing read flag, a separate `ACCOUNT_COMPARISONS_DELETE=1` opt-in, an exact HTTPS `ACCOUNT_ORIGIN` matching both the request URL and the browser's Origin header, and an active session. Send exactly one valid comparison ID and no body. A successful deletion returns `200 {"status":"deleted"}`; both an unknown ID and a comparison owned by another account return 404. Subsequent list, detail and export requests see the current active storage. Responses are private and no-store. This deletes only the cloud copy, not browser drafts, local saved comparisons, or downloaded files. No user-facing delete control or cloud import/write API is enabled. The separate gated [account deletion API](./ACCOUNT_SESSIONS.md#gated-account-deletion) removes an account and all its active-storage comparisons and sessions atomically; it does not erase browser data or recovery history.

### Recovery gate (not yet verified on remote D1)

D1 Time Travel can restore a database to a point before a deletion. Cloudflare documents a seven-day recovery window on Workers Free and thirty days on Workers Paid; confirm the actual plan and recovery window for each target database before rollout. Deletion from active storage is not immediate removal from recovery history.

- Rehearse on a disposable, isolated D1 database using two synthetic accounts and a pre-deletion recovery point. Keep access restricted; never restore the live database for this exercise.
- Confirm single-snapshot deletion leaves the other account and the local browser untouched. Confirm account-level deletion and session revocation using the independently gated account-delete API on a disposable database before enabling either flag.
- Restore the disposable database to the pre-deletion point and demonstrate that deleted rows could reappear. Keep restored data inaccessible to application users; verify a procedure to remove all later-deleted records and revoke restored sessions before serving recovered data.
- A deletion ledger outside the restored database or an equivalent independently verified reconciliation procedure is still required. The [authenticated inventory reference and proposed external authority](./ACCOUNT_RECOVERY.md#privacy-minimized-evidence-reference) exercise the privacy-minimized evidence contract locally; the durable authority and mutation barrier are not deployed. If reconciliation cannot be proven complete, do not reopen restored private storage. Document retention and recovery behavior for users before enabling private writes.

Real staging sign-in, logout, cancellation/replay, authenticated reads and JSON export have been verified. A [local SQLite recovery rehearsal](./ACCOUNT_RECOVERY.md) now exercises restoration from a pre-deletion file backup, conservative reconciliation against keyed commitments of independently captured current synthetic data, checkpoint authentication, credential invalidation and failure rollback. It does not verify remote D1 recovery or replace the independent evidence required for production. Leave both delete flags unset until the recovery and privacy gates are verified. Keep credentials and database bindings separate across development, preview and production.

References: [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html), [OWASP CSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html), [Cloudflare D1 backups](https://developers.cloudflare.com/d1/reference/time-travel/), and [D1 limits](https://developers.cloudflare.com/d1/platform/limits/).
