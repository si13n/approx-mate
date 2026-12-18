-- Separate, purpose-bound proof. Ordinary sign-in does not access this table.
CREATE TABLE account_delete_verifications (
  session_hash TEXT PRIMARY KEY NOT NULL REFERENCES account_sessions(token_hash) ON DELETE CASCADE,
  state_hash TEXT UNIQUE NOT NULL,
  code_verifier TEXT NOT NULL,
  nonce TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  consumed INTEGER NOT NULL DEFAULT 0 CHECK (consumed IN (0, 1)),
  verified_auth_at INTEGER
);
CREATE INDEX account_delete_verifications_expiry ON account_delete_verifications(expires_at);
