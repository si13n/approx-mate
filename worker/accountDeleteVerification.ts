import { accountCookie, accountTokenHash, deleteVerificationLifetimeMs, readAccountToken, sessionCookie } from "./accountSessions"

export const googleDeleteStartPath = "/api/account/google/delete/start"
export const deleteStateCookie = "__Host-approxmate-delete-oauth"
export const clearDeleteStateCookie = accountCookie(deleteStateCookie, "", 0)

type Database = Pick<D1Database, "prepare" | "batch">

export async function deletionSessionHash(request: Request) {
  const token = readAccountToken(request, sessionCookie)
  return token ? accountTokenHash(token) : undefined
}

export async function beginDeleteVerification(db: Database, sessionHash: string, stateHash: string, verifier: string, nonce: string, now: number) {
  // Replace any earlier challenge/proof for this exact session, not for other sessions.
  await db.batch([
    db.prepare("DELETE FROM account_delete_verifications WHERE expires_at <= ?").bind(now),
    db.prepare(`INSERT INTO account_delete_verifications (session_hash, state_hash, code_verifier, nonce, expires_at)
      SELECT token_hash, ?, ?, ?, ? FROM account_sessions WHERE token_hash = ? AND expires_at > ?
      ON CONFLICT(session_hash) DO UPDATE SET state_hash = excluded.state_hash, code_verifier = excluded.code_verifier,
      nonce = excluded.nonce, expires_at = excluded.expires_at, consumed = 0, verified_auth_at = NULL`)
      .bind(stateHash, verifier, nonce, now + deleteVerificationLifetimeMs, sessionHash, now),
  ])
  return Boolean(await db.prepare("SELECT state_hash FROM account_delete_verifications WHERE session_hash = ? AND state_hash = ?")
    .bind(sessionHash, stateHash).first())
}

export async function consumeDeleteVerification(db: Database, sessionHash: string, stateHash: string, now: number) {
  return db.prepare(`UPDATE account_delete_verifications SET consumed = 1
    WHERE session_hash = ? AND state_hash = ? AND consumed = 0 AND expires_at > ?
    AND EXISTS (SELECT 1 FROM account_sessions WHERE token_hash = ? AND expires_at > ?)
    RETURNING code_verifier, nonce`).bind(sessionHash, stateHash, now, sessionHash, now)
    .first<{ code_verifier: string; nonce: string }>()
}

export async function finishDeleteVerification(db: Database, sessionHash: string, stateHash: string, issuer: string, subject: string, authTime: unknown, now: number) {
  // Google reports auth_time in seconds; iat is not evidence of fresh authentication.
  if (typeof authTime !== "number" || !Number.isSafeInteger(authTime) || authTime <= 0) return false
  const authenticatedAt = authTime * 1000
  if (!Number.isSafeInteger(authenticatedAt) || authenticatedAt > now ||
      authenticatedAt <= now - deleteVerificationLifetimeMs) return false
  // Match the still-valid original session AND verified identity atomically. A later
  // challenge, logout, rotation or account deletion makes this update a no-op.
  return Boolean(await db.prepare(`UPDATE account_delete_verifications
    SET verified_auth_at = ?, code_verifier = '', nonce = ''
    WHERE session_hash = ? AND state_hash = ? AND consumed = 1 AND verified_auth_at IS NULL AND expires_at > ?
    AND EXISTS (SELECT 1 FROM account_sessions s JOIN accounts a ON a.id = s.account_id
      WHERE s.token_hash = ? AND s.expires_at > ? AND a.issuer = ? AND a.subject = ?)
    RETURNING session_hash`).bind(authenticatedAt, sessionHash, stateHash, now, sessionHash, now, issuer, subject).first())
}
