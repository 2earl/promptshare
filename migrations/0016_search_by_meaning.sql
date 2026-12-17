-- Search by meaning (docs/DESIGN.md §4.6). Only adds a table and triggers, so it is safe with the
-- code live before it.

-- Prompts and skills whose vector in the Vectorize index is out of date: new, changed, made public
-- or private, blocked, or deleted. The scheduled run reads the item when its turn comes, so a
-- second change while it waits adds nothing. No text is kept here.
CREATE TABLE search_queue (
  kind      TEXT NOT NULL CHECK (kind IN ('prompt', 'skill')),
  item_id   TEXT NOT NULL,
  queued_at INTEGER NOT NULL,
  -- After a failure: when to try again (src/search.ts SEARCH.retryAfter).
  next_at   INTEGER NOT NULL DEFAULT 0,
  attempts  INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (kind, item_id)
) STRICT, WITHOUT ROWID;
CREATE INDEX search_queue_next ON search_queue (next_at, queued_at);

-- Queueing in the database, so no way of saving (website, assistants, API, admins, account
-- deletion) can miss it.
CREATE TRIGGER prompts_search_new AFTER INSERT ON prompts BEGIN
  INSERT INTO search_queue (kind, item_id, queued_at) VALUES ('prompt', new.id, unixepoch())
  ON CONFLICT (kind, item_id) DO UPDATE SET queued_at = excluded.queued_at, next_at = 0, attempts = 0;
END;
CREATE TRIGGER prompts_search_change
AFTER UPDATE OF title, description, body, tags, visibility, audience, status ON prompts BEGIN
  INSERT INTO search_queue (kind, item_id, queued_at) VALUES ('prompt', new.id, unixepoch())
  ON CONFLICT (kind, item_id) DO UPDATE SET queued_at = excluded.queued_at, next_at = 0, attempts = 0;
END;
CREATE TRIGGER prompts_search_gone AFTER DELETE ON prompts BEGIN
  INSERT INTO search_queue (kind, item_id, queued_at) VALUES ('prompt', old.id, unixepoch())
  ON CONFLICT (kind, item_id) DO UPDATE SET queued_at = excluded.queued_at, next_at = 0, attempts = 0;
END;

CREATE TRIGGER skills_search_new AFTER INSERT ON skills BEGIN
  INSERT INTO search_queue (kind, item_id, queued_at) VALUES ('skill', new.id, unixepoch())
  ON CONFLICT (kind, item_id) DO UPDATE SET queued_at = excluded.queued_at, next_at = 0, attempts = 0;
END;
CREATE TRIGGER skills_search_change
AFTER UPDATE OF name, description, body, tags, visibility, audience, status ON skills BEGIN
  INSERT INTO search_queue (kind, item_id, queued_at) VALUES ('skill', new.id, unixepoch())
  ON CONFLICT (kind, item_id) DO UPDATE SET queued_at = excluded.queued_at, next_at = 0, attempts = 0;
END;
CREATE TRIGGER skills_search_gone AFTER DELETE ON skills BEGIN
  INSERT INTO search_queue (kind, item_id, queued_at) VALUES ('skill', old.id, unixepoch())
  ON CONFLICT (kind, item_id) DO UPDATE SET queued_at = excluded.queued_at, next_at = 0, attempts = 0;
END;

-- Everything saved so far.
INSERT INTO search_queue (kind, item_id, queued_at) SELECT 'prompt', id, unixepoch() FROM prompts;
INSERT INTO search_queue (kind, item_id, queued_at) SELECT 'skill', id, unixepoch() FROM skills;
