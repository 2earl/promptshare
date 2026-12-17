import type { ItemType } from './evaluations';
import { ftsQuery } from './prompts';

/**
 * What admins look up at /admin (docs/DESIGN.md §8b). Admins find and read what others can see
 * already. A private item's text is only shown to them when someone reported it, Claude flagged
 * it, or it was decided on (`mayRead`).
 */

export interface AdminItem {
  type: ItemType;
  id: string;
  title: string;
  description: string;
  body: string;
  tags: string[];
  ownerUid: string;
  author: string | null;
  /** private, users or web. */
  visibility: string;
  status: 'active' | 'restricted' | 'removed';
  createdAt: number;
  updatedAt: number;
}

export type AdminItemSummary = Omit<AdminItem, 'body' | 'tags'>;

interface Row {
  type: ItemType;
  id: string;
  title: string;
  description: string;
  body: string;
  tags: string;
  owner_uid: string;
  author: string | null;
  visibility: string;
  status: AdminItem['status'];
  created_at: number;
  updated_at: number;
}

const columns = (type: ItemType) =>
  `'${type}' AS type, i.id, i.${type === 'prompt' ? 'title' : 'name'} AS title, i.description,
   i.owner_uid, pr.handle AS author, i.status, i.created_at, i.updated_at,
   CASE i.visibility WHEN 'public' THEN i.audience ELSE 'private' END AS visibility`;
const from = (type: ItemType) =>
  `FROM ${type === 'prompt' ? 'prompts' : 'skills'} i LEFT JOIN profiles pr ON pr.uid = i.owner_uid`;

const toSummary = (row: Omit<Row, 'body' | 'tags'>): AdminItemSummary => ({
  type: row.type,
  id: row.id,
  title: row.title,
  description: row.description,
  ownerUid: row.owner_uid,
  author: row.author,
  visibility: row.visibility,
  status: row.status,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export async function adminItem(
  db: D1Database,
  type: ItemType,
  id: string,
): Promise<AdminItem | null> {
  const row = await db
    .prepare(`SELECT ${columns(type)}, i.body, i.tags ${from(type)} WHERE i.id = ?`)
    .bind(id)
    .first<Row>();
  return row ? { ...toSummary(row), body: row.body, tags: JSON.parse(row.tags) as string[] } : null;
}

/** Whether an admin may read the item's text: it is public, or there is a reason to look. */
export async function mayRead(db: D1Database, item: AdminItem): Promise<boolean> {
  if (item.visibility !== 'private' || item.status !== 'active') return true;
  const row = await db
    .prepare(
      `SELECT EXISTS (SELECT 1 FROM evaluations WHERE content_type = ?1 AND content_id = ?2
                AND outcome IN ('flagged', 'blocked') AND reviewed_at IS NULL)
           OR EXISTS (SELECT 1 FROM messages WHERE kind = 'report' AND closed_at IS NULL
                AND instr(content_url, ?2) > 0) AS yes`,
    )
    .bind(item.type, item.id)
    .first<{ yes: number }>();
  return row?.yes === 1;
}

/** An open report about an item: decided there, the reporter gets an answer too. */
export async function openReportOn(db: D1Database, id: string): Promise<string | null> {
  const row = await db
    .prepare(
      `SELECT id FROM messages WHERE kind = 'report' AND closed_at IS NULL AND instr(content_url, ?) > 0
       ORDER BY created_at LIMIT 1`,
    )
    .bind(id)
    .first<{ id: string }>();
  return row?.id ?? null;
}

export type ContentFilter = 'public' | 'blocked';

/** Public items, or the ones moderation blocked; newest change first, or by words. */
export async function listContent(
  db: D1Database,
  filter: ContentFilter,
  query: string,
  limit = 50,
): Promise<AdminItemSummary[]> {
  const match = ftsQuery(query);
  const where =
    filter === 'public'
      ? "i.status = 'active' AND i.visibility = 'public'"
      : "i.status <> 'active'";
  const select = (type: ItemType) => {
    const table = type === 'prompt' ? 'prompts' : 'skills';
    return `SELECT ${columns(type)} ${from(type)} WHERE ${where}${
      match ? ` AND i.rowid IN (SELECT rowid FROM ${table}_fts WHERE ${table}_fts MATCH ?2)` : ''
    }`;
  };
  const { results } = await db
    .prepare(
      `SELECT * FROM (${select('prompt')} UNION ALL ${select('skill')}) ORDER BY updated_at DESC LIMIT ?1`,
    )
    .bind(...(match ? [limit, match] : [limit]))
    .all<Row>();
  return results.map(toSummary);
}

/** A prompt or skill named by an ID or an address of this site, or an author's @handle. */
export async function findByReference(
  db: D1Database,
  query: string,
): Promise<{ item: { type: ItemType; id: string } } | { uid: string } | null> {
  const id = /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/.exec(query.toLowerCase())?.[0];
  if (id) {
    const row = await db
      .prepare(
        `SELECT 'prompt' AS type FROM prompts WHERE id = ?1 UNION ALL SELECT 'skill' FROM skills WHERE id = ?1`,
      )
      .bind(id)
      .first<{ type: ItemType }>();
    return row ? { item: { type: row.type, id } } : null;
  }
  const handle = /^@([a-z0-9-]{3,30})$/.exec(query.trim().toLowerCase())?.[1];
  if (!handle) return null;
  const row = await db
    .prepare('SELECT uid FROM profiles WHERE handle = ?')
    .bind(handle)
    .first<{ uid: string }>();
  return row ? { uid: row.uid } : null;
}

export interface Author {
  uid: string;
  handle: string | null;
  suspendedUntil: number | null;
  prompts: number;
  skills: number;
  flagged: number;
  blocked: number;
  items: AdminItemSummary[];
}

/** One author: what others can see of them, and what moderation did. Null: nothing is known. */
export async function authorByUid(db: D1Database, uid: string): Promise<Author | null> {
  const row = await db
    .prepare(
      `SELECT (SELECT handle FROM profiles WHERE uid = ?1) AS handle,
         (SELECT publishing_suspended_until FROM profiles WHERE uid = ?1) AS until,
         (SELECT COUNT(*) FROM prompts WHERE owner_uid = ?1) AS prompts,
         (SELECT COUNT(*) FROM skills WHERE owner_uid = ?1) AS skills,
         (SELECT COUNT(*) FROM evaluations WHERE owner_uid = ?1 AND outcome = 'flagged') AS flagged,
         (SELECT COUNT(*) FROM evaluations WHERE owner_uid = ?1 AND outcome = 'blocked') AS blocked`,
    )
    .bind(uid)
    .first<{
      handle: string | null;
      until: number | null;
      prompts: number;
      skills: number;
      flagged: number;
      blocked: number;
    }>();
  if (!row || (row.handle === null && row.prompts + row.skills === 0)) return null;
  const visible = "WHERE i.owner_uid = ?1 AND (i.visibility = 'public' OR i.status <> 'active')";
  const { results } = await db
    .prepare(
      `SELECT * FROM (SELECT ${columns('prompt')} ${from('prompt')} ${visible}
         UNION ALL SELECT ${columns('skill')} ${from('skill')} ${visible})
       ORDER BY updated_at DESC LIMIT 100`,
    )
    .bind(uid)
    .all<Row>();
  return {
    uid,
    handle: row.handle,
    suspendedUntil: row.until,
    prompts: row.prompts,
    skills: row.skills,
    flagged: row.flagged,
    blocked: row.blocked,
    items: results.map(toSummary),
  };
}

/** How much waits for an admin: for the header's link and the tabs. */
export async function waitingCounts(db: D1Database): Promise<{ review: number; messages: number }> {
  const row = await db
    .prepare(
      `SELECT (SELECT COUNT(*) FROM evaluations WHERE outcome IN ('flagged', 'blocked') AND reviewed_at IS NULL) AS review,
         (SELECT COUNT(*) FROM messages WHERE closed_at IS NULL) AS messages`,
    )
    .first<{ review: number; messages: number }>();
  return { review: row?.review ?? 0, messages: row?.messages ?? 0 };
}

export async function contentCounts(db: D1Database, now: number) {
  const row = await db
    .prepare(
      `SELECT (SELECT COUNT(*) FROM prompts WHERE visibility = 'public' AND status = 'active') AS prompts,
         (SELECT COUNT(*) FROM skills WHERE visibility = 'public' AND status = 'active') AS skills,
         (SELECT COUNT(*) FROM prompts WHERE published_at > ?1) + (SELECT COUNT(*) FROM skills WHERE published_at > ?1) AS published,
         (SELECT COUNT(*) FROM prompts WHERE status <> 'active') + (SELECT COUNT(*) FROM skills WHERE status <> 'active') AS blocked,
         (SELECT COUNT(*) FROM profiles WHERE publishing_suspended_until > ?2) AS suspended`,
    )
    .bind(now - 7 * 24 * 60 * 60, now)
    .first<{
      prompts: number;
      skills: number;
      published: number;
      blocked: number;
      suspended: number;
    }>();
  if (!row) throw new Error('no counts');
  return row;
}
export type ContentCounts = Awaited<ReturnType<typeof contentCounts>>;

export interface Activity {
  at: number;
  event: string;
  uid: string | null;
  handle: string | null;
  detail: Record<string, unknown>;
}

/** What admins did and what was blocked automatically, from the security log (90 days). */
export async function listActivity(db: D1Database, limit = 100): Promise<Activity[]> {
  const { results } = await db
    .prepare(
      `SELECT a.at, a.event, a.actor_user_id AS uid, a.detail, pr.handle FROM audit_events a
       LEFT JOIN profiles pr ON pr.uid = a.actor_user_id
       WHERE a.event LIKE 'admin.%' OR a.event = 'evaluation.blocked'
       ORDER BY a.at DESC, a.rowid DESC LIMIT ?`,
    )
    .bind(limit)
    .all<{
      at: number;
      event: string;
      uid: string | null;
      detail: string | null;
      handle: string | null;
    }>();
  return results.map((r) => ({
    at: r.at,
    event: r.event,
    uid: r.uid,
    handle: r.handle,
    detail: r.detail ? (JSON.parse(r.detail) as Record<string, unknown>) : {},
  }));
}
