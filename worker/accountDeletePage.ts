import { accountDeletePath, getAccountDeleteResponse } from "./accountDelete"
import { googleDeleteStartPath } from "./accountDeleteVerification"
import { deletePageCopy, deletePageLocale, type DeletePageLocale } from "./accountDeletePageCopy"
import { accountCookie, accountRequestHasBody, getCurrentDeleteVerification, getSessionAccountId } from "./accountSessions"
import { getGoogleSignInResponse, type GoogleAccountEnv } from "./googleSignIn"

export const deletePagePath = "/account/delete"
const verifyPath = deletePagePath + "/verify"
const confirmPath = deletePagePath + "/confirm"
const uiCookie = "__Host-approxmate-delete-ui"
const clearUiCookie = accountCookie(uiCookie, "", 0)
const hashPattern = /^[a-f0-9]{64}$/

const styles = `
* { box-sizing: border-box; }
body { margin: 0; background: #fdfdff; color: #0f172a; font: 1rem/1.55 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; }
header, main { width: min(100% - 32px, 640px); margin-inline: auto; }
header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding-block: 20px; }
.brand { font-weight: 750; font-size: 1.25rem; color: #090a12; }
nav { display: flex; flex-wrap: wrap; gap: 4px; }
nav a { display: inline-flex; min-width: 48px; min-height: 48px; align-items: center; justify-content: center; border-radius: 8px; color: #52637a; text-decoration: none; }
nav a[aria-current] { color: #1d4ed8; background: #eff6ff; font-weight: 650; }
main { margin-block: 24px 48px; }
h1 { margin: 0 0 16px; font-size: clamp(1.75rem, 5vw, 2.25rem); letter-spacing: -.035em; line-height: 1.2; overflow-wrap: anywhere; }
h2 { margin: 0 0 8px; font-size: 1.25rem; line-height: 1.35; }
p { margin: 0 0 12px; }
.muted { color: #52637a; }
.panel { padding: clamp(16px, 4vw, 24px); margin-block: 24px 0; border: 1px solid #e2e8f0; border-radius: 16px; background: white; box-shadow: 0 8px 28px rgb(28 41 68 / 5%); }
.alert { border-radius: 12px; padding: 12px 16px; background: #fff1f2; color: #991b1b; margin: 12px 0; }
.ok { color: #047857; background: #ecfef8; border-radius: 12px; padding: 12px 16px; }
.actions { display: flex; flex-wrap: wrap; align-items: stretch; justify-content: flex-end; gap: 8px; margin-top: 20px; }
button, .button { display: inline-flex; align-items: center; justify-content: center; min-height: 48px; max-width: 100%; padding: 10px 16px; border-radius: 8px; border: 1px solid #cbd5e1; color: #1d4ed8; background: white; font: inherit; font-weight: 600; text-align: center; text-decoration: none; cursor: pointer; overflow-wrap: anywhere; }
.primary { background: linear-gradient(100deg, #6d35e7, #2563eb); color: white; border-color: transparent; }
.danger { background: #b91c1c; color: white; border-color: #b91c1c; }
a:hover, button:hover { filter: brightness(.95); }
:focus-visible { outline: 3px solid #2563eb; outline-offset: 3px; }
@media (max-width: 480px) { main { margin-top: 12px; } .actions > * { width: 100%; } }
`

type State = "verify" | "verified" | "signedOut" | "unavailable" | "deleted"
type Notice = "failure" | "stale" | "unknown"
function pageUrl(locale: DeletePageLocale, retry = false) {
  return `${deletePagePath}?lang=${locale}${retry ? "&retry=1" : ""}`
}

function page(locale: DeletePageLocale, state: State, status = 200, proof?: string, notice?: Notice, cookies: string[] = []) {
  const t = deletePageCopy[locale]
  const title = state === "deleted" ? t.deletedTitle : t.title
  const cancel = `<a class="button" href="/compare">${t.cancel}</a>`
  const verify = `<form action="${verifyPath}?lang=${locale}" method="post"><div class="actions">${cancel}<button class="primary" type="submit">${notice ? t.retry : t.verify}</button></div></form>`
  const content = state === "deleted"
    ? `<p class="ok" role="status">${t.deleted}</p><div class="actions"><a class="button" href="/compare">${t.back}</a></div>`
    : `<p>${t.scope}</p><p class="muted">${t.limits}</p>
      ${notice ? `<p class="alert" role="alert">${t[notice]}</p>` : ""}
      <section class="panel" aria-labelledby="step-title">
      ${state === "verified" && proof && hashPattern.test(proof)
        ? `<h2 id="step-title">${t.confirmTitle}</h2><p class="ok">${t.verified}</p><p>${t.warning}</p>
          <form action="${confirmPath}?lang=${locale}" method="post"><input type="hidden" name="proof" value="${proof}"><div class="actions">${cancel}<button class="danger" type="submit">${t.confirm}</button></div></form>`
        : state === "verify"
          ? `<h2 id="step-title">${t.verifyTitle}</h2><p>${t.verifyDescription}</p>${verify}`
          : `<h2 id="step-title">${t[state === "signedOut" ? "signedOut" : "unavailable"]}</h2><div class="actions"><a class="button" href="/compare">${t.back}</a></div>`}
      </section>`
  const headers = new Headers({
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "private, no-store",
    "Vary": "Cookie",
    // Same-origin form posts must carry Origin. Cross-origin navigation does not leak URLs.
    "Referrer-Policy": "same-origin",
    "X-Robots-Tag": "noindex",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://accounts.google.com; frame-ancestors 'none'; base-uri 'none'",
  })
  for (const cookie of cookies) headers.append("Set-Cookie", cookie)
  return new Response(`<!doctype html><html lang="${locale === "ua" ? "uk" : locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} · ApproxMate</title><style>${styles}</style></head>
    <body><header><span class="brand">ApproxMate</span><nav aria-label="${t.language}">${(["en", "pl", "ua"] as const).map(lang =>
      `<a href="${pageUrl(lang, Boolean(notice))}" lang="${lang === "ua" ? "uk" : lang}"${lang === locale ? ' aria-current="page"' : ""}>${lang.toUpperCase()}</a>`).join("")}</nav></header>
    <main><h1>${title}</h1>${content}</main></body></html>`, { status, headers })
}

export function isDeletePageAvailable(request: Request, env: GoogleAccountEnv) {
  const url = new URL(request.url)
  return env.ACCOUNT_DELETE === "1" && env.ACCOUNT_DB && env.GOOGLE_OAUTH_CLIENT_ID && env.GOOGLE_OAUTH_CLIENT_SECRET
    && url.protocol === "https:" && url.origin === env.ACCOUNT_ORIGIN
}

async function currentPage(request: Request, env: GoogleAccountEnv, locale: DeletePageLocale, notice?: Notice, status = 200) {
  try {
    if (!await getSessionAccountId(request, env.ACCOUNT_DB!)) return page(locale, "signedOut", 401)
    const proof = await getCurrentDeleteVerification(request, env.ACCOUNT_DB!)
    return proof && hashPattern.test(proof) && !notice
      ? page(locale, "verified", 200, proof)
      : page(locale, "verify", status, undefined, notice)
  } catch {
    return page(locale, "unavailable", 503)
  }
}

// Only accept the single small, URL-encoded value emitted by the confirmation form.
async function submittedProof(request: Request): Promise<string | undefined> {
  if (request.headers.get("Content-Type")?.split(";")[0] !== "application/x-www-form-urlencoded" || !request.body) return
  const reader = request.body.getReader()
  let text = ""
  const decoder = new TextDecoder()
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (value.byteLength + text.length > 70) {
        void reader.cancel().catch(() => {})
        return
      }
      text += decoder.decode(value, { stream: true })
    }
    text += decoder.decode()
    return /^proof=[a-f0-9]{64}$/.test(text) ? text.slice(6) : undefined
  } catch { return }
  finally { reader.releaseLock() }
}

export function isDeletePagePath(path: string) {
  return path === deletePagePath || path === verifyPath || path === confirmPath
}

export async function getDeletePageResponse(request: Request, env: GoogleAccountEnv): Promise<Response> {
  const url = new URL(request.url)
  const locale = deletePageLocale(url.searchParams.get("lang"))
  if (!isDeletePageAvailable(request, env)) return page(locale, "unavailable", 503)
  const isPage = url.pathname === deletePagePath
  if (request.method !== (isPage ? "GET" : "POST")) return new Response(null, {
    status: 405, headers: { Allow: isPage ? "GET" : "POST", "Cache-Control": "private, no-store" },
  })
  if (isPage) return currentPage(request, env, locale, url.searchParams.get("retry") === "1" ? "failure" : undefined)
  if (request.headers.get("Origin") !== url.origin) return page(locale, "unavailable", 403)

  if (url.pathname === verifyPath) {
    if (await accountRequestHasBody(request)) return page(locale, "unavailable", 400)
    const response = await getGoogleSignInResponse(new Request(url.origin + googleDeleteStartPath, {
      method: "POST", headers: request.headers,
    }), env)
    if (response.status !== 303) return currentPage(request, env, locale, "failure", response.status)
    const location = new URL(response.headers.get("Location")!)
    const state = location.searchParams.get("state")!
    // Carry only a locale and the already generated browser-bound state. It cannot grant deletion.
    response.headers.append("Set-Cookie", accountCookie(uiCookie, locale + "." + state, 10 * 60))
    return response
  }
  const proof = await submittedProof(request)
  if (!proof) return currentPage(request, env, locale, "stale", 400)
  const headers = new Headers(request.headers)
  headers.delete("Content-Type")
  headers.delete("Content-Length")
  headers.set("X-ApproxMate-Confirm", "delete-account")
  const response = await getAccountDeleteResponse(new Request(url.origin + accountDeletePath, {
    method: "DELETE", headers,
  }), env, proof)
  if (response.status === 200) return page(locale, "deleted", 200, undefined, undefined, [...response.headers.getSetCookie(), clearUiCookie])
  if (response.status === 401) return page(locale, "signedOut", 401)
  return currentPage(request, env, locale, response.status === 403 ? "stale" : "unknown", response.status)
}

// Adapt only callbacks initiated by the staging UI. The regular JSON contract and ordinary OAuth stay unchanged.
export function redirectDeletePageCallback(request: Request, response: Response): Response {
  if (request.method !== "GET" || response.status === 303) return response
  const url = new URL(request.url)
  const state = url.searchParams.get("state")
  const cookies = (request.headers.get("Cookie") ?? "").split(";").map(cookie => cookie.trim())
    .filter(cookie => cookie.startsWith(uiCookie + "="))
  const match = cookies.length === 1 && /^(en|pl|ua)\.([A-Za-z0-9_-]{43})$/.exec(cookies[0].slice(uiCookie.length + 1))
  if (!match || match[2] !== state || url.searchParams.getAll("state").length !== 1) return response
  const headers = new Headers({
    Location: pageUrl(deletePageLocale(match[1]), response.status !== 200),
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
  })
  for (const cookie of response.headers.getSetCookie()) headers.append("Set-Cookie", cookie)
  headers.append("Set-Cookie", clearUiCookie)
  return new Response(null, { status: 303, headers })
}
