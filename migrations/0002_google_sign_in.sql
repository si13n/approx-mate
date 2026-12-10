CREATE TABLE account_oauth_transactions (
  state_hash TEXT PRIMARY KEY NOT NULL,
  code_verifier TEXT NOT NULL,
  nonce TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX account_oauth_transactions_expiry ON account_oauth_transactions(expires_at);
