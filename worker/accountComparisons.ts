import { readSavedComparisonImportEntry, type SavedComparison } from "../src/lib/savedComparisonSnapshot"

type Database = Pick<D1Database, "prepare">
type SnapshotRow = { id: string; saved_at: number; snapshot: string }

function readRow(row: SnapshotRow): SavedComparison {
  const { offers, name } = JSON.parse(row.snapshot)
  const entry = readSavedComparisonImportEntry({ id: row.id, savedAt: row.saved_at, offers, name })
  if (!entry) throw new Error("Invalid stored comparison")
  return entry
}

// Callers must resolve accountId from the authenticated session before accessing the store.
export async function insertAccountComparison(database: Database, accountId: string, value: unknown) {
  const entry = readSavedComparisonImportEntry(value)
  if (!entry) return "invalid"
  const snapshot = JSON.stringify({ offers: entry.offers, name: entry.name })
  if (new TextEncoder().encode(snapshot).byteLength > 4096) return "invalid"
  const inserted = await database.prepare(
    "INSERT INTO account_comparisons (account_id, id, saved_at, snapshot) VALUES (?, ?, ?, ?) ON CONFLICT (account_id, id) DO NOTHING RETURNING id",
  ).bind(accountId, entry.id, entry.savedAt, snapshot).first()
  return inserted ? "created" : "existing"
}

export async function listAccountComparisons(
  database: Database, accountId: string, limit: number, after?: Pick<SavedComparison, "id" | "savedAt">,
): Promise<SavedComparison[]> {
  const query = "SELECT id, saved_at, snapshot FROM account_comparisons WHERE account_id = ?"
  const order = " ORDER BY saved_at DESC, id LIMIT ?"
  const statement = after
    ? database.prepare(query + " AND saved_at <= ? AND (saved_at < ? OR id > ?)" + order)
        .bind(accountId, after.savedAt, after.savedAt, after.id, limit)
    : database.prepare(query + order).bind(accountId, limit)
  const { results } = await statement.all<SnapshotRow>()
  return results.map(readRow)
}

export async function readAccountComparison(database: Database, accountId: string, id: string): Promise<SavedComparison | undefined> {
  const row = await database.prepare(
    "SELECT id, saved_at, snapshot FROM account_comparisons WHERE account_id = ? AND id = ?",
  ).bind(accountId, id).first<SnapshotRow>()
  if (row) return readRow(row)
}

export async function deleteAccountComparison(database: Database, accountId: string, id: string): Promise<boolean> {
  const deleted = await database.prepare(
    "DELETE FROM account_comparisons WHERE account_id = ? AND id = ? RETURNING id",
  ).bind(accountId, id).first()
  return Boolean(deleted)
}
