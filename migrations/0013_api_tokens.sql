-- Personal API tokens for the REST API at /api/v1 (docs/DESIGN.md §6b). Owner, 2026-12-05.
-- Only the HMAC of a token is stored; the token is shown once, when it is created. Only adds a
-- table, so it is safe with the code live before it.
CREATE TABLE api_tokens (
  id           TEXT PRIMARY KEY,
  uid          TEXT NOT NULL,
  name         TEXT NOT NULL,
  prefix       TEXT NOT NULL,                 -- the first characters, to recognise it in a list
  token_hash   TEXT NOT NULL UNIQUE,
  scopes       TEXT NOT NULL,                 -- JSON array: read, write, sessions
  created_at   INTEGER NOT NULL,
  expires_at   INTEGER NOT NULL,
  last_used_at INTEGER
) STRICT;
CREATE INDEX api_tokens_uid ON api_tokens (uid, created_at);
CREATE INDEX api_tokens_expires ON api_tokens (expires_at);
