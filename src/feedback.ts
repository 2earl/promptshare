/**
 * The public feedback board (docs/DESIGN.md §9e): ideas and problems people post, others vote
 * for, and admins answer. Anyone can read it; posting and voting need a 2earl account. A post an
 * admin hid (spam, abuse) is visible only to its author and admins.
 */

export const FEEDBACK_LIMITS = {
  title: 120,
  body: 4_000,
  answer: 2_000,
  /** Posts per person in 24 hours. */
  perDay: 5,
  /** Posts shown on one page of the board. */
  page: 50,
} as const;

export const FEEDBACK_STATUSES = ['open', 'planned', 'started', 'done', 'declined'] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export const FEEDBACK_SORTS = ['top', 'new'] as const;
export type FeedbackSort = (typeof FEEDBACK_SORTS)[number];

export const isFeedbackStatus = (value: unknown): value is FeedbackStatus =>
  typeof value === 'string' && (FEEDBACK_STATUSES as readonly string[]).includes(value);

/** Done and declined posts take no more votes. */
export const isClosed = (status: FeedbackStatus) => status === 'done' || status === 'declined';

export class FeedbackError extends Error {
  override name = 'FeedbackError';
}

export interface FeedbackPost {
  id: string;
  title: string;
  body: string;
  status: FeedbackStatus;
  answer: string | null;
  answeredAt: number | null;
  hidden: boolean;
  votes: number;
  /** The author's handle, if they chose one. */
  author: string | null;
  mine: boolean;
  votedByYou: boolean;
  createdAt: number;
}

interface PostRow {
  id: string;
  author_uid: string;
  title: string;
  body: string;
  status: FeedbackStatus;
  answer: string | null;
  answered_at: number | null;
  hidden: number;
  votes: number;
  created_at: number;
  author: string | null;
  voted: number;
}

/** ?1 is the viewer ('' when signed out). */
const SELECT = `SELECT f.*, pr.handle AS author,
  EXISTS (SELECT 1 FROM feedback_votes v WHERE v.post_id = f.id AND v.uid = ?1) AS voted
  FROM feedback_posts f LEFT JOIN profiles pr ON pr.uid = f.author_uid`;

/** What a viewer may see: every visible post, and their own hidden ones; admins see all. */
const VISIBLE = (admin: boolean) => (admin ? '1 = 1' : `(f.hidden = 0 OR f.author_uid = ?1)`);

function toPost(row: PostRow, uid: string): FeedbackPost {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    status: row.status,
    answer: row.answer,
    answeredAt: row.answered_at,
    hidden: row.hidden === 1,
    votes: row.votes,
    author: row.author,
    mine: uid !== '' && row.author_uid === uid,
    votedByYou: row.voted === 1,
    createdAt: row.created_at,
  };
}

export interface FeedbackQuery {
  sort: FeedbackSort;
  /** Only posts with this status; all when absent. */
  status?: FeedbackStatus | undefined;
}

/** The board: most votes or newest first, optionally one status. */
export async function listFeedback(
  db: D1Database,
  uid: string,
  query: FeedbackQuery,
  admin = false,
): Promise<FeedbackPost[]> {
  const where = [VISIBLE(admin)];
  if (query.status) where.push('f.status = ?2');
  const order = query.sort === 'new' ? 'f.created_at DESC' : 'f.votes DESC, f.created_at DESC';
  const { results } = await db
    .prepare(
      `${SELECT} WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ${String(FEEDBACK_LIMITS.page)}`,
    )
    .bind(uid, ...(query.status ? [query.status] : []))
    .all<PostRow>();
  return results.map((row) => toPost(row, uid));
}

/** How many visible posts have each status, for the board's filter. */
export async function feedbackCounts(db: D1Database): Promise<Record<FeedbackStatus, number>> {
  const { results } = await db
    .prepare('SELECT status, COUNT(*) AS n FROM feedback_posts WHERE hidden = 0 GROUP BY status')
    .all<{ status: FeedbackStatus; n: number }>();
  const counts = { open: 0, planned: 0, started: 0, done: 0, declined: 0 };
  for (const row of results) counts[row.status] = row.n;
  return counts;
}

export async function getFeedback(
  db: D1Database,
  uid: string,
  id: string,
  admin = false,
): Promise<FeedbackPost | null> {
  const row = await db
    .prepare(`${SELECT} WHERE f.id = ?2 AND ${VISIBLE(admin)}`)
    .bind(uid, id)
    .first<PostRow>();
  return row ? toPost(row, uid) : null;
}

export interface FeedbackInput {
  title: string;
  body: string;
}

export type FeedbackErrors = Partial<Record<keyof FeedbackInput, string>>;

export function validateFeedback(input: FeedbackInput): FeedbackErrors {
  const errors: FeedbackErrors = {};
  const title = input.title.trim();
  if (!title) errors.title = 'Give your idea or problem a short title.';
  else if (title.length > FEEDBACK_LIMITS.title) {
    errors.title = `The title can be at most ${String(FEEDBACK_LIMITS.title)} characters.`;
  }
  if (input.body.trim().length > FEEDBACK_LIMITS.body) {
    errors.body = `The details can be at most ${String(FEEDBACK_LIMITS.body)} characters.`;
  }
  return errors;
}

/** Posts an idea; its author's vote comes with it. */
export async function createFeedback(
  db: D1Database,
  uid: string,
  now: number,
  input: FeedbackInput,
): Promise<string> {
  const errors = validateFeedback(input);
  const first = Object.values(errors)[0];
  if (first) throw new FeedbackError(first);
  const recent = await db
    .prepare('SELECT COUNT(*) AS n FROM feedback_posts WHERE author_uid = ? AND created_at > ?')
    .bind(uid, now - 24 * 60 * 60)
    .first<{ n: number }>();
  if ((recent?.n ?? 0) >= FEEDBACK_LIMITS.perDay) {
    throw new FeedbackError(
      `You posted ${String(FEEDBACK_LIMITS.perDay)} times in the last 24 hours. Vote for existing posts, or try again tomorrow.`,
    );
  }
  const id = crypto.randomUUID();
  await db.batch([
    db
      .prepare(
        `INSERT INTO feedback_posts (id, author_uid, title, body, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(id, uid, input.title.trim(), input.body.trim(), now, now),
    db
      .prepare('INSERT INTO feedback_votes (post_id, uid, created_at) VALUES (?, ?, ?)')
      .bind(id, uid, now),
  ]);
  return id;
}

/**
 * Adds the viewer's vote, or takes it back. Only on a post they can see that is still open for
 * votes. Returns whether they vote for it now.
 */
export async function toggleVote(
  db: D1Database,
  uid: string,
  id: string,
  now: number,
): Promise<boolean> {
  const post = await getFeedback(db, uid, id);
  if (!post || post.hidden) throw new FeedbackError('That post doesn’t exist.');
  if (post.votedByYou) {
    await db
      .prepare('DELETE FROM feedback_votes WHERE post_id = ? AND uid = ?')
      .bind(id, uid)
      .run();
    return false;
  }
  if (isClosed(post.status)) throw new FeedbackError('This post is closed and takes no votes.');
  await db
    .prepare(
      'INSERT INTO feedback_votes (post_id, uid, created_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING',
    )
    .bind(id, uid, now)
    .run();
  return true;
}

/** The author deletes their own post, with its votes. */
export async function deleteFeedback(db: D1Database, uid: string, id: string): Promise<boolean> {
  const result = await db
    .prepare('DELETE FROM feedback_posts WHERE id = ? AND author_uid = ?')
    .bind(id, uid)
    .run();
  return result.meta.changes > 0;
}

/** An admin sets the status and answer (an empty answer removes it). */
export async function answerFeedback(
  db: D1Database,
  id: string,
  now: number,
  status: FeedbackStatus,
  answer: string,
): Promise<boolean> {
  const text = answer.trim();
  if (text.length > FEEDBACK_LIMITS.answer) {
    throw new FeedbackError(
      `The answer can be at most ${String(FEEDBACK_LIMITS.answer)} characters.`,
    );
  }
  const result = await db
    .prepare(
      `UPDATE feedback_posts SET status = ?2, answer = ?3,
         answered_at = CASE WHEN ?3 IS NULL THEN NULL WHEN answer IS ?3 THEN answered_at ELSE ?4 END,
         updated_at = ?4
       WHERE id = ?1`,
    )
    .bind(id, status, text || null, now)
    .run();
  return result.meta.changes > 0;
}

/** An admin hides a post (spam, abuse) or shows it again. */
export async function hideFeedback(
  db: D1Database,
  id: string,
  now: number,
  hidden: boolean,
): Promise<boolean> {
  const result = await db
    .prepare('UPDATE feedback_posts SET hidden = ?, updated_at = ? WHERE id = ?')
    .bind(hidden ? 1 : 0, now, id)
    .run();
  return result.meta.changes > 0;
}

/** For /admin: posts nobody answered yet. */
export async function unansweredFeedback(db: D1Database): Promise<number> {
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS n FROM feedback_posts WHERE hidden = 0 AND answer IS NULL AND status = 'open'`,
    )
    .first<{ n: number }>();
  return row?.n ?? 0;
}
