import {
  authorizationCodeGrant, buildAuthorizationUrl, calculatePKCECodeChallenge,
  ClientSecretPost, Configuration, enableNonRepudiationChecks, randomPKCECodeVerifier,
} from "openid-client"
import {
  accountCookie, accountJson, accountTokenHash, createAccountSession, randomAccountToken, readAccountToken,
} from "./accountSessions"

export interface GoogleAccountEnv {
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

  const start = url.pathname === googleStartPath
  const method = start ? "POST" : "GET"
  if (request.method !== method) return accountJson("method-not-allowed", 405, { Allow: method })
  if (start && request.headers.get("Origin") !== origin) return accountJson("forbidden", 403)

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
    })

    try {
      const now = Date.now()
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

  const state = readAccountToken(request, stateCookie)
  if (!state || url.searchParams.getAll("state").length !== 1 || url.searchParams.get("state") !== state) {
    return accountJson("sign-in-failed", 400)
  }
  const finished = { "Set-Cookie": clearGoogleSignInCookie }
  let transaction: { code_verifier: string; nonce: string } | null
  try {
    transaction = await db.prepare(
      "DELETE FROM account_oauth_transactions WHERE state_hash = ? AND expires_at > ? RETURNING code_verifier, nonce",
    ).bind(await accountTokenHash(state), Date.now()).first()
  } catch {
    return accountJson("unavailable", 503)
  }
  if (!transaction) return accountJson("sign-in-failed", 400, finished)

  let subject: string | undefined
  try {
    const tokens = await authorizationCodeGrant(config, url, {
      expectedState: state,
      expectedNonce: transaction.nonce,
      pkceCodeVerifier: transaction.code_verifier,
    })
    subject = tokens.claims()?.sub
  } catch {
    return accountJson("sign-in-failed", 400, finished)
  }
  if (!subject) return accountJson("sign-in-failed", 400, finished)

  try {
    const session = await createAccountSession(request, db, { issuer: googleIssuer, subject })
    return redirect(origin + "/compare", [clearGoogleSignInCookie, session])
  } catch {
    return accountJson("unavailable", 503, finished)
  }
}
