import { createSavedComparisonExport, isSavedComparisonId, type SavedComparison } from "../src/lib/savedComparisonSnapshot"
import { listAccountComparisons, readAccountComparison } from "./accountComparisons"
import { accountJson, getSessionAccountId } from "./accountSessions"

export const accountComparisonsPath = "/api/account/comparisons"
export const accountComparisonExportPath = accountComparisonsPath + "/export"
const listPageSize = 20
const exportPageSize = 100

export function isAccountComparisonReadPath(pathname: string) {
  return pathname === accountComparisonsPath || pathname === accountComparisonExportPath
}

export interface AccountComparisonReadEnv {
  ACCOUNT_DB?: D1Database
  ACCOUNT_COMPARISONS_READ?: string
}

function readCursor(cursor: string): Pick<SavedComparison, "id" | "savedAt"> | undefined {
  const colon = cursor.indexOf(":")
  if (colon < 1 || colon > 16) return
  const timestamp = cursor.slice(0, colon)
  const id = cursor.slice(colon + 1)
  const savedAt = Number(timestamp)
  if (/^(0|[1-9][0-9]*)$/.test(timestamp) && savedAt <= 8_640_000_000_000_000 && isSavedComparisonId(id)) {
    return { savedAt, id }
  }
}

export async function getAccountComparisonReads(request: Request, env: AccountComparisonReadEnv): Promise<Response> {
  const { ACCOUNT_DB: database, ACCOUNT_COMPARISONS_READ: enabled } = env
  if (!database || enabled !== "1") return accountJson("unavailable", 503)
  if (request.method !== "GET") return accountJson("method-not-allowed", 405, { Allow: "GET" })

  try {
    const accountId = await getSessionAccountId(request, database)
    if (!accountId) return accountJson("signed-out", 401)

    const url = new URL(request.url)
    const exporting = url.pathname === accountComparisonExportPath
    const params = url.searchParams
    const ids = params.getAll("id")
    const cursors = params.getAll("cursor")
    if (ids.length > 1 || cursors.length > 1 || (ids.length && (cursors.length || exporting))) {
      return accountJson("invalid-request", 400)
    }

    if (ids.length) {
      if (!isSavedComparisonId(ids[0])) return accountJson("invalid-request", 400)
      const comparison = await readAccountComparison(database, accountId, ids[0])
      return comparison ? accountJson({ comparison }) : accountJson("not-found", 404)
    }

    const after = cursors.length ? readCursor(cursors[0]) : undefined
    if (cursors.length && !after) return accountJson("invalid-request", 400)
    const pageSize = exporting ? exportPageSize : listPageSize
    const results = await listAccountComparisons(database, accountId, pageSize + 1, after)
    const comparisons = results.slice(0, pageSize)
    const last = comparisons.at(-1)
    const nextCursor = results.length > pageSize && last ? `${last.savedAt}:${last.id}` : null
    if (exporting) {
      const headers = new Headers({ "Content-Disposition": 'attachment; filename="approxmate-comparisons.json"' })
      if (nextCursor) {
        const query = new URLSearchParams({ cursor: nextCursor })
        headers.set("Link", `<${accountComparisonExportPath}?${query}>; rel="next"`)
      }
      return accountJson(createSavedComparisonExport(comparisons), 200, headers)
    }
    return accountJson({ comparisons, nextCursor })
  } catch {
    return accountJson("unavailable", 503)
  }
}
