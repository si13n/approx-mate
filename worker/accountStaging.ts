import { deletePagePath, getDeletePageResponse, isDeletePageAvailable, isDeletePagePath, redirectDeletePageCallback } from "./accountDeletePage"
import { googleDeleteStartPath } from "./accountDeleteVerification"
import { accountDeletePath, getAccountDeleteResponse, type AccountDeleteEnv } from "./accountDelete"
import { getAccountComparisonDelete, isAccountComparisonDeleteRequest, type AccountComparisonDeleteEnv } from "./accountComparisonDelete"
import { getAccountComparisonReads, isAccountComparisonReadPath } from "./accountComparisonReads"
import { getAccountSessionResponse } from "./accountSessions"
import { getGoogleSignInResponse, googleCallbackPath, googleStartPath, type GoogleAccountEnv } from "./googleSignIn"

const page = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>ApproxMate account staging</title>
    <style>
      body { font: 1rem/1.5 system-ui, sans-serif; margin: 3rem auto; max-width: 38rem; padding: 0 1rem; }
      button { font: inherit; padding: .5rem .75rem; }
      form, p { margin: 1rem 0; }
    </style>
  </head>
  <body>
    <main>
      <h1>ApproxMate account staging</h1>
      <form action="${googleStartPath}" method="post">
        <button type="submit">Sign in with Google</button>
      </form>
      <p><a href="/api/account/session">Check session</a></p>
      <form action="/api/account/logout" method="post">
        <button type="submit">Sign out of ApproxMate</button>
      </form>
    </main>
  </body>
</html>`

export default {
  async fetch(request: Request, env: GoogleAccountEnv & AccountComparisonDeleteEnv & AccountDeleteEnv) {
    const { pathname } = new URL(request.url)
    if (isDeletePagePath(pathname)) return getDeletePageResponse(request, env)
    if (pathname === googleStartPath || pathname === googleDeleteStartPath || pathname === googleCallbackPath) {
      const response = await getGoogleSignInResponse(request, env)
      return pathname === googleCallbackPath ? redirectDeletePageCallback(request, response) : response
    }
    if (pathname === "/api/account/session" || pathname === "/api/account/logout") {
      return getAccountSessionResponse(request, env.ACCOUNT_DB)
    }
    if (pathname === accountDeletePath) {
      return getAccountDeleteResponse(request, env)
    }

    if (isAccountComparisonDeleteRequest(request)) {
      return getAccountComparisonDelete(request, env)
    }

    if (isAccountComparisonReadPath(pathname)) {
      return getAccountComparisonReads(request, env)
    }
    if (pathname !== "/" && pathname !== "/compare") {
      return new Response("Not found", { status: 404 })
    }
    if (request.method !== "GET") {
      return new Response(null, { status: 405, headers: { Allow: "GET" } })
    }
    const showDelete = isDeletePageAvailable(request, env)
    return new Response(showDelete ? page.replace("</main>", `<p><a href="${deletePagePath}">Delete your account</a></p></main>`) : page, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
        // Same-origin form POSTs need an Origin header for the account routes.
        "Referrer-Policy": "same-origin",
        "X-Robots-Tag": "noindex",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://accounts.google.com; frame-ancestors 'none'; base-uri 'none'",
      },
    })
  },
} satisfies ExportedHandler<GoogleAccountEnv & AccountComparisonDeleteEnv & AccountDeleteEnv>
