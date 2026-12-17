-- The public feedback board at /feedback (docs/DESIGN.md §9e). Only adds tables and triggers, so it
-- is safe with the code live before it.

-- An idea or problem someone signed in posted. Anyone can read it; admins set its status, answer
-- it and hide it (spam, abuse), after which only its author and admins see it.
CREATE TABLE feedback_posts (
  id          TEXT PRIMARY KEY,
  author_uid  TEXT NOT NULL,
  title       TEXT NOT NULL,
  body        TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'open'
              CHECK (status IN ('open', 'planned', 'started', 'done', 'declined')),
  -- An admin's answer, shown under the post.
  answer      TEXT,
  answered_at INTEGER,
  hidden      INTEGER NOT NULL DEFAULT 0 CHECK (hidden IN (0, 1)),
  votes       INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
) STRICT;
CREATE INDEX feedback_top ON feedback_posts (hidden, votes DESC, created_at DESC);
CREATE INDEX feedback_new ON feedback_posts (hidden, created_at DESC);
CREATE INDEX feedback_author ON feedback_posts (author_uid, created_at);

-- One vote per person and post.
CREATE TABLE feedback_votes (
  post_id    TEXT NOT NULL,
  uid        TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (post_id, uid)
) STRICT, WITHOUT ROWID;
CREATE INDEX feedback_votes_uid ON feedback_votes (uid);

-- The count on the post follows the votes, however they are added or removed.
CREATE TRIGGER feedback_vote_added AFTER INSERT ON feedback_votes BEGIN
  UPDATE feedback_posts SET votes = votes + 1 WHERE id = new.post_id;
END;
CREATE TRIGGER feedback_vote_removed AFTER DELETE ON feedback_votes BEGIN
  UPDATE feedback_posts SET votes = MAX(votes - 1, 0) WHERE id = old.post_id;
END;
CREATE TRIGGER feedback_post_gone AFTER DELETE ON feedback_posts BEGIN
  DELETE FROM feedback_votes WHERE post_id = old.id;
END;
