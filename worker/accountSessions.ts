const sessionCookie = "__Host-approxmate-session"
const sessionLifetimeSeconds = 7 * 24 * 60 * 60

export function accountCookie(name: string, value: string, maxAge: number) {
  return `${name}=${value}; Path=/; Max-Age=${maxAge}; Secure; HttpOnly; SameSite=Lax`
}

export function readAccountToken(request: Request, name: string): string | undefined {
  const cookies = request.headers.get("Cookie")?.split(";") ?? []
  const matches = cookies.map(cookie => cookie.trim()).filter(cookie => cookie.startsWith(`${name}=`))
  if (matches.length !== 1) return
  const token = matches[0].slice(name.length + 1)
  return /^[A-Za-z0-9_-]{43}$/.test(token) ? token : undefined
}

export async function accountTokenHash(token: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("")
}

export function randomAccountToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

export async function createAccountSession(request: Request, database: Pick<D1Database, "prepare" | "batch">, identity: {
  issuer: string
  subject: string
}): Promise<string> {
  const { issuer, subject } = identity
  const token = randomAccountToken()
  const previous = readAccountToken(request, sessionCookie)
  const statements = [
    database.prepare("INSERT INTO accounts (id, issuer, subject) VALUES (?, ?, ?) ON CONFLICT (issuer, subject) DO NOTHING")
      .bind(crypto.randomUUID(), issuer, subject),
    database.prepare(
      "INSERT INTO account_sessions (token_hash, account_id, expires_at) SELECT ?, id, ? FROM accounts WHERE issuer = ? AND subject = ?",
    ).bind(await accountTokenHash(token), Date.now() + sessionLifetimeSeconds * 1000, issuer, subject),
  ]
  if (previous) {
    statements.push(database.prepare("DELETE FROM account_sessions WHERE token_hash = ?").bind(await accountTokenHash(previous)))
  }
  await database.batch(statements)
  return accountCookie(sessionCookie, token, sessionLifetimeSeconds)
}

export async function getSessionAccountId(request: Request, database: Pick<D1Database, "prepare">): Promise<string | undefined> {
  const token = readAccountToken(request, sessionCookie)
  if (!token) return
  const row = await database.prepare(
    "SELECT account_id FROM account_sessions WHERE token_hash = ? AND expires_at > ?",
  ).bind(await accountTokenHash(token), Date.now()).first<{ account_id: string }>()
  return row?.account_id
}

export function accountJson(body: string | object, code = 200, extraHeaders?: HeadersInit): Response {
  const headers = new Headers(extraHeaders)
  headers.set("Cache-Control", "private, no-store")
  headers.set("Referrer-Policy", "no-referrer")
  headers.set("Vary", "Cookie")
  return Response.json(typeof body === "string" ? { status: body } : body, { status: code, headers })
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
      const token = readAccountToken(request, sessionCookie)
      if (token) {
        await database.prepare("DELETE FROM account_sessions WHERE token_hash = ?")
          .bind(await accountTokenHash(token)).run()
      }
      return accountJson("signed-out", 200, { "Set-Cookie": accountCookie(sessionCookie, "", 0) })
    }

    const accountId = await getSessionAccountId(request, database)
    return accountJson(accountId ? "signed-in" : "signed-out")
  } catch {
    return accountJson("unavailable", 503)
  }
}
