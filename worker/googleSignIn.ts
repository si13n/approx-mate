import {
  authorizationCodeGrant, buildAuthorizationUrl, calculatePKCECodeChallenge,
  ClientSecretPost, Configuration, enableNonRepudiationChecks, randomPKCECodeVerifier,
} from "openid-client"
import {
  accountCookie, accountJson, accountRequestHasBody, accountTokenHash, createAccountSession, randomAccountToken, readAccountToken,
} from "./accountSessions"
import {
  beginDeleteVerification, clearDeleteStateCookie, consumeDeleteVerification, deleteStateCookie,
  deletionSessionHash, finishDeleteVerification, googleDeleteStartPath,
} from "./accountDeleteVerification"

export interface GoogleAccountEnv {
  ACCOUNT_DELETE?: string
  ACCOUNT_DB?: D1Database
  ACCOUNT_ORIGIN?: string
  GOOGLE_OAUTH_CLIENT_ID?: string
  GOOGLE_OAUTH_CLIENT_SECRET?: string
}

export const googleStartPath = "/api/account/google/start"
export const googleCallbackPath = "/api/account/google/callback"
const googleIssuer = "https://accounts.google.com"
const stateCookie = "__Host-approxmate-oauth"
const transactionLifetimeSeconds = 5 * 60
export const clearGoogleSignInCookie = accountCookie(stateCookie, "", 0)

function configuredOrigin(value: string | undefined): string | undefined {
  if (!value) return
  try {
    const url = new URL(value)
    if (url.protocol === "https:" && url.origin === value) return value
  } catch {
    // Unconfigured deployments keep Google sign-in unavailable.
  }
}

function googleConfiguration(clientId: string, secret: string): Configuration {
  const config = new Configuration({
    issuer: googleIssuer,
    authorization_endpoint: "https://accounts.google.com/o/oauth2/v2/auth",
    token_endpoint: "https://oauth2.googleapis.com/token",
    jwks_uri: "https://www.googleapis.com/oauth2/v3/certs",
    id_token_signing_alg_values_supported: ["RS256"],
    code_challenge_methods_supported: ["S256"],
  }, clientId, { id_token_signed_response_alg: "RS256" }, ClientSecretPost(secret))
  config.timeout = 8
  enableNonRepudiationChecks(config)
  return config
}

function redirect(url: string, cookies: string[]): Response {
  const headers = new Headers({
    Location: url,
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
  })
  for (const cookie of cookies) headers.append("Set-Cookie", cookie)
  return new Response(null, { status: 303, headers })
}

export async function getGoogleSignInResponse(request: Request, env: GoogleAccountEnv): Promise<Response> {
  const { ACCOUNT_DB: db, GOOGLE_OAUTH_CLIENT_ID: clientId, GOOGLE_OAUTH_CLIENT_SECRET: secret } = env
  const origin = configuredOrigin(env.ACCOUNT_ORIGIN)
  const url = new URL(request.url)
  if (!db || !origin || !clientId || !secret || url.origin !== origin) return accountJson("unavailable", 503)

  const deleteStart = url.pathname === googleDeleteStartPath
  const start = url.pathname === googleStartPath || deleteStart
  const method = start ? "POST" : "GET"
  if (request.method !== method) return accountJson("method-not-allowed", 405, { Allow: method })
  if (start && request.headers.get("Origin") !== origin) return accountJson("forbidden", 403)

  if (deleteStart && env.ACCOUNT_DELETE !== "1") return accountJson("unavailable", 503)
  if (deleteStart && (url.search !== "" || await accountRequestHasBody(request))) return accountJson("invalid-request", 400)
  const config = googleConfiguration(clientId, secret)
  if (start) {
    const state = randomAccountToken()
    const nonce = randomAccountToken()
    const verifier = randomPKCECodeVerifier()
    const location = buildAuthorizationUrl(config, {
      redirect_uri: origin + googleCallbackPath,
      scope: "openid",
      state,
      nonce,
      code_challenge: await calculatePKCECodeChallenge(verifier),
      code_challenge_method: "S256",
      ...(deleteStart ? {
        prompt: "select_account",
        claims: JSON.stringify({ id_token: { auth_time: { essential: true } } }),
      } : {}),
    })

    try {
      const now = Date.now()
      if (deleteStart) {
        const sessionHash = await deletionSessionHash(request)
        if (!sessionHash || !await beginDeleteVerification(db, sessionHash, await accountTokenHash(state), verifier, nonce, now)) {
          return accountJson("signed-out", 401)
        }
        return redirect(location.href, [accountCookie(deleteStateCookie, state, transactionLifetimeSeconds)])
      }
      await db.batch([
        db.prepare("DELETE FROM account_oauth_transactions WHERE expires_at <= ?").bind(now),
        db.prepare("INSERT INTO account_oauth_transactions (state_hash, code_verifier, nonce, expires_at) VALUES (?, ?, ?, ?)")
          .bind(await accountTokenHash(state), verifier, nonce, now + transactionLifetimeSeconds * 1000),
      ])
      return redirect(location.href, [accountCookie(stateCookie, state, transactionLifetimeSeconds)])
    } catch {
      return accountJson("unavailable", 503)
    }
  }

  const state = url.searchParams.get("state")
  const normalMatch = Boolean(state && readAccountToken(request, stateCookie) === state)
  const deleteMatch = Boolean(state && readAccountToken(request, deleteStateCookie) === state)
  if (!state || url.searchParams.getAll("state").length !== 1 || normalMatch === deleteMatch) {
    return accountJson("sign-in-failed", 400)
  }
  if (deleteMatch && env.ACCOUNT_DELETE !== "1") return accountJson("unavailable", 503)
  const finished = { "Set-Cookie": deleteMatch ? clearDeleteStateCookie : clearGoogleSignInCookie }
  const sessionHash = deleteMatch ? await deletionSessionHash(request) : undefined
  if (deleteMatch && !sessionHash) return accountJson("signed-out", 401, finished)
  let transaction: { code_verifier: string; nonce: string } | null
  try {
    transaction = deleteMatch
      ? await consumeDeleteVerification(db, sessionHash!, await accountTokenHash(state), Date.now())
      : await db.prepare(
          "DELETE FROM account_oauth_transactions WHERE state_hash = ? AND expires_at > ? RETURNING code_verifier, nonce",
        ).bind(await accountTokenHash(state), Date.now()).first()
  } catch {
    return accountJson("unavailable", 503)
  }
  if (!transaction) return accountJson("sign-in-failed", 400, finished)

  let subject: string | undefined
  let authTime: unknown
  try {
    const tokens = await authorizationCodeGrant(config, url, {
      expectedState: state,
      expectedNonce: transaction.nonce,
      pkceCodeVerifier: transaction.code_verifier,
    })
    subject = tokens.claims()?.sub
    authTime = tokens.claims()?.auth_time
  } catch {
    return accountJson("sign-in-failed", 400, finished)
  }
  if (!subject) return accountJson("sign-in-failed", 400, finished)

  try {
    if (deleteMatch) {
      const verified = await finishDeleteVerification(db, sessionHash!, await accountTokenHash(state), googleIssuer, subject, authTime, Date.now())
      return accountJson(verified ? "verified" : "reauth-required", verified ? 200 : 403, finished)
    }
    const session = await createAccountSession(request, db, { issuer: googleIssuer, subject })
    return redirect(origin + "/compare", [clearGoogleSignInCookie, session])
  } catch {
    return accountJson("unavailable", 503, finished)
  }
}
