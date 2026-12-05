-- Earlier versions of a skill, as prompt_versions (docs/DESIGN.md §4.3, §4b): the newest 10 per
-- skill, owner only. Only adds a table, so it is safe with the code live before it.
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
