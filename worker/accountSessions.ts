const sessionCookie = "__Host-approxmate-session"
const clearSessionCookie = `${sessionCookie}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax`

function readSessionToken(request: Request): string | undefined {
  const cookies = request.headers.get("Cookie")?.split(";") ?? []
  const matches = cookies.map(cookie => cookie.trim()).filter(cookie => cookie.startsWith(`${sessionCookie}=`))
  if (matches.length !== 1) return
  const token = matches[0].slice(sessionCookie.length + 1)
  return /^[A-Za-z0-9_-]{43}$/.test(token) ? token : undefined
}

async function tokenHash(token: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("")
}

export async function getSessionAccountId(request: Request, database: Pick<D1Database, "prepare">): Promise<string | undefined> {
  const token = readSessionToken(request)
  if (!token) return
  const row = await database.prepare(
    "SELECT account_id FROM account_sessions WHERE token_hash = ? AND expires_at > ?",
  ).bind(await tokenHash(token), Date.now()).first<{ account_id: string }>()
  return row?.account_id
}

function accountJson(status: string, code = 200, extraHeaders?: HeadersInit): Response {
  const headers = new Headers(extraHeaders)
  headers.set("Cache-Control", "private, no-store")
  headers.set("Vary", "Cookie")
  return Response.json({ status }, { status: code, headers })
}

export async function getAccountSessionResponse(request: Request, database?: Pick<D1Database, "prepare">): Promise<Response> {
  const logout = new URL(request.url).pathname === "/api/account/logout"
  const method = logout ? "POST" : "GET"
  if (request.method !== method) return accountJson("method-not-allowed", 405, { Allow: method })
  if (logout && request.headers.get("Origin") !== new URL(request.url).origin) {
    return accountJson("forbidden", 403)
  }
  if (!database) return accountJson("unavailable", logout ? 503 : 200)

  try {
    if (logout) {
      const token = readSessionToken(request)
      if (token) {
        await database.prepare("DELETE FROM account_sessions WHERE token_hash = ?")
          .bind(await tokenHash(token)).run()
      }
      return accountJson("signed-out", 200, { "Set-Cookie": clearSessionCookie })
    }

    const accountId = await getSessionAccountId(request, database)
    return accountJson(accountId ? "signed-in" : "signed-out")
  } catch {
    return accountJson("unavailable", 503)
  }
}
