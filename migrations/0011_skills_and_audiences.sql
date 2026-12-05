-- Who a public prompt is for, and skills (docs/DESIGN.md §4.5, §4b). Owner, 2026-12-05.
-- Backward compatible with the code live before it: columns and tables are only added, and the
-- one rebuilt table keeps every value the earlier code writes.

-- A public prompt is for signed-in 2earl users ('users', what "public" meant until now) or for
-- anyone on the web ('web'). Ignored while the prompt is private.
ALTER TABLE prompts ADD COLUMN audience TEXT NOT NULL DEFAULT 'users'
  CHECK (audience IN ('users', 'web'));
CREATE INDEX prompts_web ON prompts (audience, visibility, status, updated_at);

-- Skills (agentskills.io): a name, a description saying when to use it, and instructions. They
-- have the same visibility as prompts and are shared the same way.
CREATE TABLE skills (
  id           TEXT PRIMARY KEY,
  owner_uid    TEXT NOT NULL,
  name         TEXT NOT NULL,                 -- lowercase letters, digits and hyphens
  description  TEXT NOT NULL,
  body         TEXT NOT NULL,                 -- the instructions: SKILL.md without its header
  tags         TEXT NOT NULL DEFAULT '[]',    -- JSON array of strings
  visibility   TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'public')),
  audience     TEXT NOT NULL DEFAULT 'users' CHECK (audience IN ('users', 'web')),
  status       TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'restricted', 'removed')),
  copied_from  TEXT,
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL,
  published_at INTEGER,
  UNIQUE (owner_uid, name)
) STRICT;
CREATE INDEX skills_owner ON skills (owner_uid, updated_at);
CREATE INDEX skills_public ON skills (visibility, status, audience, updated_at);

CREATE VIRTUAL TABLE skills_fts USING fts5 (
  name, description, tags, body,
  content = 'skills', content_rowid = 'rowid', tokenize = 'unicode61 remove_diacritics 2'
);
CREATE TRIGGER skills_ai AFTER INSERT ON skills BEGIN
  INSERT INTO skills_fts (rowid, name, description, tags, body)
  VALUES (new.rowid, new.name, new.description, new.tags, new.body);
END;
CREATE TRIGGER skills_ad AFTER DELETE ON skills BEGIN
  INSERT INTO skills_fts (skills_fts, rowid, name, description, tags, body)
  VALUES ('delete', old.rowid, old.name, old.description, old.tags, old.body);
END;
CREATE TRIGGER skills_au AFTER UPDATE ON skills BEGIN
  INSERT INTO skills_fts (skills_fts, rowid, name, description, tags, body)
  VALUES ('delete', old.rowid, old.name, old.description, old.tags, old.body);
  INSERT INTO skills_fts (rowid, name, description, tags, body)
  VALUES (new.rowid, new.name, new.description, new.tags, new.body);
END;

-- A private skill shared with chosen people, as prompt_shares (§4.1).
CREATE TABLE skill_shares (
  id            TEXT PRIMARY KEY,
  skill_id      TEXT NOT NULL REFERENCES skills (id) ON DELETE CASCADE,
  owner_uid     TEXT NOT NULL,
  recipient_uid TEXT NOT NULL,
  email         TEXT NOT NULL,
  created_at    INTEGER NOT NULL,
  UNIQUE (skill_id, recipient_uid)
) STRICT;
CREATE INDEX skill_shares_recipient ON skill_shares (recipient_uid);
CREATE INDEX skill_shares_owner ON skill_shares (owner_uid, created_at);

-- Moderation decisions can be about a skill. SQLite can't change a CHECK constraint in place, so
-- the table is rebuilt with its rows.
CREATE TABLE moderation_decisions_new (
  id            TEXT PRIMARY KEY,
  created_at    INTEGER NOT NULL,
  report_id     TEXT,
  content_type  TEXT NOT NULL CHECK (content_type IN ('prompt', 'skill', 'entry', 'account', 'none')),
  content_id    TEXT,
  session_id    TEXT,
  affected_uid  TEXT,
  action        TEXT NOT NULL CHECK (action IN ('none', 'restrict', 'remove', 'suspend', 'threat', 'reverse')),
  ground        TEXT CHECK (ground IN ('illegal', 'terms')),
  law           TEXT,
  explanation   TEXT NOT NULL,
  until_at      INTEGER,
  content_title TEXT
) STRICT;
INSERT INTO moderation_decisions_new SELECT id, created_at, report_id, content_type, content_id,
  session_id, affected_uid, action, ground, law, explanation, until_at, content_title
  FROM moderation_decisions;
DROP TABLE moderation_decisions;
ALTER TABLE moderation_decisions_new RENAME TO moderation_decisions;
CREATE INDEX moderation_decisions_affected ON moderation_decisions (affected_uid, created_at);
CREATE INDEX moderation_decisions_created ON moderation_decisions (created_at);

-- Earlier versions of a skill, as prompt_versions (§4.3): the newest 10 per skill, owner only.
CREATE TABLE skill_versions (
  id          TEXT PRIMARY KEY,
  skill_id    TEXT NOT NULL,
  owner_uid   TEXT NOT NULL,
  name        TEXT NOT NULL,
  description TEXT NOT NULL,
  body        TEXT NOT NULL,
  tags        TEXT NOT NULL,
  saved_at    INTEGER NOT NULL,
  replaced_at INTEGER NOT NULL
) STRICT;
CREATE INDEX skill_versions_skill ON skill_versions (skill_id, replaced_at);
CREATE INDEX skill_versions_owner ON skill_versions (owner_uid);
