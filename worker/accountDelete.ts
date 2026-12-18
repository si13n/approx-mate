import { clearDeleteStateCookie } from "./accountDeleteVerification"
import { accountJson, accountRequestHasBody, clearAccountSessionCookie, deleteVerifiedAccount } from "./accountSessions"
import { clearGoogleSignInCookie } from "./googleSignIn"

export const accountDeletePath = "/api/account"

export interface AccountDeleteEnv {
  ACCOUNT_DB?: D1Database
  ACCOUNT_ORIGIN?: string
  ACCOUNT_DELETE?: string
}

export async function getAccountDeleteResponse(request: Request, env: AccountDeleteEnv, expectedVerification?: string): Promise<Response> {
  const { ACCOUNT_DB: database, ACCOUNT_ORIGIN: origin } = env
  const url = new URL(request.url)
  // Independent opt-in. Never enable this operation solely by enabling comparison reads/deletes.
  if (!database || env.ACCOUNT_DELETE !== "1" || url.protocol !== "https:" || url.origin !== origin) {
    return accountJson("unavailable", 503)
  }
  if (request.method !== "DELETE") return accountJson("method-not-allowed", 405, { Allow: "DELETE" })
  if (request.headers.get("Origin") !== origin) return accountJson("forbidden", 403)
  if (url.search !== "" || await accountRequestHasBody(request) || request.headers.get("X-ApproxMate-Confirm") !== "delete-account") {
    return accountJson("invalid-request", 400)
  }

  try {
    const status = await deleteVerifiedAccount(request, database, expectedVerification)
    if (status === "signed-out") return accountJson(status, 401)
    if (status === "reauth-required") return accountJson(status, 403)

    // The D1 foreign keys cascade account deletion to all owned comparisons and sessions.
    const headers = new Headers()
    headers.append("Set-Cookie", clearAccountSessionCookie())
    headers.append("Set-Cookie", clearGoogleSignInCookie)
    headers.append("Set-Cookie", clearDeleteStateCookie)
    return accountJson("deleted", 200, headers)
  } catch {
    return accountJson("unavailable", 503)
  }
}
