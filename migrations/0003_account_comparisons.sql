CREATE TABLE account_comparisons (
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  id TEXT NOT NULL CHECK (length(id) BETWEEN 1 AND 128),
  saved_at INTEGER NOT NULL CHECK (saved_at >= 0),
  snapshot TEXT NOT NULL CHECK (length(CAST(snapshot AS BLOB)) <= 4096 AND json_valid(snapshot)),
  PRIMARY KEY (account_id, id)
);

CREATE INDEX account_comparisons_newest ON account_comparisons(account_id, saved_at DESC, id);
