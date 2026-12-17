import { isSavedComparisonId } from "../src/lib/savedComparisonSnapshot"
import { accountComparisonsPath, type AccountComparisonReadEnv } from "./accountComparisonReads"
import { deleteAccountComparison } from "./accountComparisons"
import { accountJson, getSessionAccountId } from "./accountSessions"

export interface AccountComparisonDeleteEnv extends AccountComparisonReadEnv {
  ACCOUNT_ORIGIN?: string
  ACCOUNT_COMPARISONS_DELETE?: string
}

export function isAccountComparisonDeleteRequest(request: Request) {
  return request.method === "DELETE" && new URL(request.url).pathname === accountComparisonsPath
}

export async function getAccountComparisonDelete(request: Request, env: AccountComparisonDeleteEnv): Promise<Response> {
  const { ACCOUNT_DB: database, ACCOUNT_ORIGIN: origin } = env
  const url = new URL(request.url)
  // Never enable a destructive operation solely by enabling reads.
  if (!database || env.ACCOUNT_COMPARISONS_READ !== "1" || env.ACCOUNT_COMPARISONS_DELETE !== "1"
    || url.protocol !== "https:" || url.origin !== origin) {
    return accountJson("unavailable", 503)
  }
  if (request.headers.get("Origin") !== origin) return accountJson("forbidden", 403)

  try {
    const accountId = await getSessionAccountId(request, database)
    if (!accountId) return accountJson("signed-out", 401)

    const ids = url.searchParams.getAll("id")
    if (ids.length !== 1 || !isSavedComparisonId(ids[0]) || url.searchParams.size !== 1 || request.body !== null) {
      return accountJson("invalid-request", 400)
    }

    const deleted = await deleteAccountComparison(database, accountId, ids[0])
    // Missing and other-account IDs are deliberately indistinguishable.
    return deleted ? accountJson("deleted") : accountJson("not-found", 404)
  } catch {
    return accountJson("unavailable", 503)
  }
}
