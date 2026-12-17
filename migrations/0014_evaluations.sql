-- Claude evaluates prompts and skills against the content rules (docs/DESIGN.md §8a). Only adds
-- tables, columns and triggers, so it is safe with the code live before it.

-- One row per evaluation: the queue, the progress an admin follows, and the result.
CREATE TABLE evaluations (
  id            TEXT PRIMARY KEY,
  content_type  TEXT NOT NULL CHECK (content_type IN ('prompt', 'skill')),
  content_id    TEXT NOT NULL,
  owner_uid     TEXT NOT NULL,
  -- skipped: nothing to do (no longer visible to others, or the same text was already cleared).
  state         TEXT NOT NULL DEFAULT 'queued' CHECK (state IN ('queued', 'running', 'done', 'failed', 'skipped')),
  cause         TEXT NOT NULL CHECK (cause IN ('saved', 'changed', 'published', 'requested', 'existing')),
  priority      INTEGER NOT NULL DEFAULT 0,   -- 2 asked for by an admin, 1 public, 0 private
  queued_at     INTEGER NOT NULL,
  next_try_at   INTEGER NOT NULL DEFAULT 0,
  started_at    INTEGER,
  finished_at   INTEGER,
  attempts      INTEGER NOT NULL DEFAULT 0,
  note          TEXT,                         -- why it waits, failed or was skipped; never content
  content_hash  TEXT,                         -- SHA-256 of the text evaluated
  model         TEXT,
  input_tokens  INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  verdict       TEXT CHECK (verdict IN ('ok', 'review', 'block')),
  confidence    TEXT CHECK (confidence IN ('low', 'medium', 'high')),
  categories    TEXT NOT NULL DEFAULT '[]',   -- JSON array, src/claude.ts CATEGORIES
  summary       TEXT,                         -- for admins
  reason        TEXT,                         -- for the author, as a draft statement of reasons
  evidence      TEXT NOT NULL DEFAULT '[]',   -- JSON array of short passages
  -- flagged: waits for an admin. blocked: blocked automatically, an admin looks next.
  outcome       TEXT CHECK (outcome IN ('clear', 'flagged', 'blocked')),
  review        TEXT CHECK (review IN ('approved', 'confirmed', 'decided', 'superseded')),
  reviewed_at   INTEGER,
  reviewed_by   TEXT,
  decision_id   TEXT
) STRICT;
-- At most one waiting evaluation per item: a later change while it waits changes nothing, because
-- the text is read when the evaluation starts.
CREATE UNIQUE INDEX evaluations_waiting ON evaluations (content_type, content_id) WHERE state = 'queued';
CREATE INDEX evaluations_state ON evaluations (state, priority, queued_at);
CREATE INDEX evaluations_item ON evaluations (content_type, content_id, queued_at);
CREATE INDEX evaluations_review ON evaluations (outcome, reviewed_at);
CREATE INDEX evaluations_owner ON evaluations (owner_uid, queued_at);

-- What evaluating costs, per day (UTC) and author. It outlives the items, so deleting one doesn't
-- reset a limit. `uid` is '' for deleted accounts.
CREATE TABLE evaluation_usage (
  day           INTEGER NOT NULL,             -- Unix days
  uid           TEXT NOT NULL,
  runs          INTEGER NOT NULL DEFAULT 0,
  input_tokens  INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, uid)
) STRICT;

-- Statements of reasons say whether automated means were used (DSA Art. 17(3)(c)), and several
-- admins can decide now.
ALTER TABLE moderation_decisions ADD COLUMN automated INTEGER NOT NULL DEFAULT 0;
ALTER TABLE moderation_decisions ADD COLUMN found_by_claude INTEGER NOT NULL DEFAULT 0;
ALTER TABLE moderation_decisions ADD COLUMN decided_by TEXT;       -- the admin; NULL if automated
ALTER TABLE moderation_decisions ADD COLUMN confirmed_at INTEGER;  -- automated: a person agreed
-- Who could see the item before, so unblocking one that was blocked by mistake restores it.
ALTER TABLE moderation_decisions ADD COLUMN prior_visibility TEXT;
ALTER TABLE moderation_decisions ADD COLUMN prior_audience TEXT;

-- Queueing in the database, so no way of saving (website, assistants, API) can miss it. Public
-- items always; private ones only while the setting `evaluate_private` is on.
CREATE TRIGGER prompts_evaluate_new AFTER INSERT ON prompts
WHEN new.status = 'active' AND (new.visibility = 'public'
  OR EXISTS (SELECT 1 FROM settings WHERE key = 'evaluate_private' AND value = 'on'))
BEGIN
  INSERT INTO evaluations (id, content_type, content_id, owner_uid, cause, priority, queued_at)
  VALUES (lower(hex(randomblob(16))), 'prompt', new.id, new.owner_uid, 'saved',
    new.visibility = 'public', unixepoch())
  ON CONFLICT (content_type, content_id) WHERE state = 'queued' DO NOTHING;
END;
CREATE TRIGGER prompts_evaluate_change AFTER UPDATE OF title, description, body, tags, visibility, audience ON prompts
WHEN new.status = 'active'
  AND (new.visibility = 'public'
    OR EXISTS (SELECT 1 FROM settings WHERE key = 'evaluate_private' AND value = 'on'))
  AND (new.title <> old.title OR new.description <> old.description OR new.body <> old.body
    OR new.tags <> old.tags
    OR (new.visibility = 'public' AND (old.visibility <> 'public' OR old.audience <> new.audience)))
BEGIN
  INSERT INTO evaluations (id, content_type, content_id, owner_uid, cause, priority, queued_at)
  VALUES (lower(hex(randomblob(16))), 'prompt', new.id, new.owner_uid,
    CASE WHEN new.visibility = 'public' AND old.visibility <> 'public' THEN 'published' ELSE 'changed' END,
    new.visibility = 'public', unixepoch())
  ON CONFLICT (content_type, content_id) WHERE state = 'queued'
    DO UPDATE SET priority = max(priority, excluded.priority);
END;
CREATE TRIGGER prompts_evaluate_gone AFTER DELETE ON prompts BEGIN
  DELETE FROM evaluations WHERE content_type = 'prompt' AND content_id = old.id;
END;

CREATE TRIGGER skills_evaluate_new AFTER INSERT ON skills
WHEN new.status = 'active' AND (new.visibility = 'public'
  OR EXISTS (SELECT 1 FROM settings WHERE key = 'evaluate_private' AND value = 'on'))
BEGIN
  INSERT INTO evaluations (id, content_type, content_id, owner_uid, cause, priority, queued_at)
  VALUES (lower(hex(randomblob(16))), 'skill', new.id, new.owner_uid, 'saved',
    new.visibility = 'public', unixepoch())
  ON CONFLICT (content_type, content_id) WHERE state = 'queued' DO NOTHING;
END;
CREATE TRIGGER skills_evaluate_change AFTER UPDATE OF name, description, body, tags, visibility, audience ON skills
WHEN new.status = 'active'
  AND (new.visibility = 'public'
    OR EXISTS (SELECT 1 FROM settings WHERE key = 'evaluate_private' AND value = 'on'))
  AND (new.name <> old.name OR new.description <> old.description OR new.body <> old.body
    OR new.tags <> old.tags
    OR (new.visibility = 'public' AND (old.visibility <> 'public' OR old.audience <> new.audience)))
BEGIN
  INSERT INTO evaluations (id, content_type, content_id, owner_uid, cause, priority, queued_at)
  VALUES (lower(hex(randomblob(16))), 'skill', new.id, new.owner_uid,
    CASE WHEN new.visibility = 'public' AND old.visibility <> 'public' THEN 'published' ELSE 'changed' END,
    new.visibility = 'public', unixepoch())
  ON CONFLICT (content_type, content_id) WHERE state = 'queued'
    DO UPDATE SET priority = max(priority, excluded.priority);
END;
CREATE TRIGGER skills_evaluate_gone AFTER DELETE ON skills BEGIN
  DELETE FROM evaluations WHERE content_type = 'skill' AND content_id = old.id;
END;

-- What is public already.
INSERT INTO evaluations (id, content_type, content_id, owner_uid, cause, priority, queued_at)
  SELECT lower(hex(randomblob(16))), 'prompt', id, owner_uid, 'existing', 1, unixepoch()
  FROM prompts WHERE status = 'active' AND visibility = 'public';
INSERT INTO evaluations (id, content_type, content_id, owner_uid, cause, priority, queued_at)
  SELECT lower(hex(randomblob(16))), 'skill', id, owner_uid, 'existing', 1, unixepoch()
  FROM skills WHERE status = 'active' AND visibility = 'public';
