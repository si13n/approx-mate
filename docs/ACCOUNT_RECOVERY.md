# Account recovery rehearsal and rollout gate

## Scope and status

The gated account and comparison deletion APIs remove data from active storage, not historical recovery points. Cloudflare D1 Time Travel overwrites the selected database in place; restoration can bring back deleted rows and previously valid credentials. See [Cloudflare's Time Travel documentation](https://developers.cloudflare.com/d1/reference/time-travel/). The actual remote recovery window and procedure are not yet verified.

The local rehearsal below uses only synthetic data and Node SQLite with ApproxMate's real D1 migrations and Worker handlers. It is not a D1 Time Travel test, a production recovery utility, or evidence that remote recovery is safe. No account flags, database bindings or public routes are changed.

## Rehearse locally

```sh
pnpm exec vitest run worker/accountRecovery.test.ts
```

The test creates temporary databases, calls the gated DELETE handlers, takes a pre-deletion file backup and an independent read-only copy of the known current state. Temporary files are removed after the test. The tests show that:

- Before reconciliation, old account and comparison rows can reappear in the backup, including a comparison ID reused by a different account. A revoked session can also look valid.
- Reconcile using a complete and independently trusted post-deletion inventory. Retain only account rows with the same ID, issuer and subject, and snapshots with the same owner, ID, timestamp and serialized content. An ID match alone is insufficient if a deleted comparison was later imported under the same ID.
- Remove **all** restored sessions and pending OAuth transactions, including those belonging to retained accounts. Deletion challenge/proof rows (migration 0004) cascade with their sessions; verify the table is empty too. Require fresh sign-in. An account deleted before the incident cannot recover its old data by signing in again using the same Google identity.
- A fresh session for the retained account sees its surviving snapshot in list and export. Deleted/replaced snapshots and snapshots created after the recovery point are not recovered by this conservative intersection. This is intentionally a privacy-first demonstration, not a complete data-loss recovery strategy.
- The independent evidence source is unchanged. Repeating reconciliation is idempotent. Missing evidence, missing schema and a simulated SQL failure do not produce a partially reconciled result.

The reference procedure lives inside the test, not the Worker or a CLI that can target a real database.

## Remote gate — pending

1. Confirm the plan and recovery window, and provision a **disposable** D1 database and restricted Worker, distinct from production and any staging database carrying real test identities. Use only synthetic accounts, comparisons and sessions. Record the database identity and schema version in the rehearsal notes, not tokens or private payloads.
2. Restrict account routes to the rehearsal operator and stop unrelated writes and background activity before taking the recovery point. Keep the database inaccessible to application users throughout the restore; only the scripted synthetic mutations described in step 3 are allowed before recovery. Establish a pre-deletion bookmark using the documented D1 Time Travel controls; verify the target independently before any restore. A Time Travel restore is destructive and must never target the live database for this exercise.
3. Exercise account deletion, snapshot deletion, logout, and account recreation. Capture independently verified evidence of the final state before restoring. This evidence must live outside the restored database. For this synthetic exercise a complete post-deletion inventory is sufficient.
4. Restore the disposable database, confirm the expected historical rows by restricted database inspection, then reconcile while still isolated. Verify ownership and exact comparison contents, clear all restored sessions and pending OAuth transactions (including session-bound deletion challenges/proofs), and independently check the final rows and foreign keys. New sign-ins must see only permitted data; old credentials must remain invalid.
5. For actual private storage, require an independently durable deletion/revocation record or another verified complete source covering the entire recovery interval. Freeze all account mutations, including sign-in callbacks, until the relevant reconciling evidence has been established. A pre-deletion backup, timestamps, integrity checks, or an incomplete inventory cannot prove whether later deletions happened. If the evidence is unavailable, incomplete, untrusted or reconciliation fails, keep restored private storage offline. The local intersection strategy does not recover new rows created after the backup or solve evidence loss/corruption.
6. Verify remote recovery and retention, document the user-visible deletion and backup behavior, review explicit confirmation/reauthentication UX, and agree on a production reconciliation design before enabling either delete flag or cloud writes. Avoid logging/exporting unnecessary private contents, credentials or identity metadata as part of the reconciliation design.

The remaining gates are tracked in [#22](https://github.com/si13n/approx-mate/issues/22) and [the saved comparison contract](./SAVED_COMPARISONS.md#recovery-gate-not-yet-verified-on-remote-d1).
