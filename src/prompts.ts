import {
  bothWays,
  meaningRanked,
  noteSearch,
  reachesFor,
  SEARCH,
  searchesBothWays,
  type MeaningResult,
  type Reach,
  type SearchDeps,
} from './search';
import { isPublic, visibilityOf, type Audience, type Visibility } from './visibility';

/**
 * Prompts (docs/DESIGN.md §4). Every query is keyed by the caller: a prompt is visible to its
 * owner always, including after moderation; while it is active, to every 2earl user if it is
 * public (for users or for the web, §4.5), and to the people it is shared with (§4.1). Without
 * a caller (someone not signed in), only active prompts public on the web. "Not found" covers
 * both missing and not visible.
 */

export const PROMPT_LIMITS = {
  title: 200,
  description: 1_000,
  body: 32 * 1024,
  tags: 10,
  tagLength: 40,
  models: 10,
  modelLength: 60,
  perUser: 2_000,
  searchResults: 20,
  /** Values given to fill a prompt's variables (§4.2). */
  fillValues: 20,
  fillValue: 8 * 1024,
  /** Earlier versions kept per prompt (§4.3). */
  versions: 10,
} as const;

export interface PromptInput {
  title: string;
  description?: string | undefined;
  body: string;
  tags?: string[] | undefined;
  models?: string[] | undefined;
}

interface PromptRow {
  id: string;
  owner_uid: string;
  title: string;
  description: string;
  body: string;
  tags: string;
  models: string;
  visibility: 'private' | 'public';
  audience: 'users' | 'web';
  status: 'active' | 'restricted' | 'removed';
  copied_from: string | null;
  created_at: number;
  updated_at: number;
  published_at: number | null;
  /** The owner's handle, if they chose one (profiles). */
  author: string | null;
  /** 1 when the owner shared it with the caller. */
  shared: number;
  /** How many people the caller shared it with; 0 unless the caller is the owner. */
  share_count: number;
}

export interface Prompt {
  id: string;
  mine: boolean;
  title: string;
  description: string;
  body: string;
  tags: string[];
  models: string[];
  /** private (you and the people you shared it with), users (signed-in 2earl users), web. */
  visibility: Visibility;
  status: 'active' | 'restricted' | 'removed';
  copiedFrom: string | null;
  /** The owner's handle: what other users see as the author. */
  author: string | null;
  /** Someone else's prompt they shared with you (§4.1). */
  sharedWithYou: boolean;
  /** Your own prompt: how many people you shared it with. */
  shareCount: number;
  /** Placeholders in the body, `{{name}}` or `{{name=default}}`, in order of first use (§4.2). */
  variables: PromptVariable[];
  createdAt: string;
  updatedAt: string;
}

export type PromptSummary = Omit<Prompt, 'body'>;

export interface PromptVariable {
  name: string;
  /** Used when no value is given; absent when the variable has none. */
  default?: string;
}

/**
 * `{{name}}` or `{{name=default}}`: a name of letters, digits, `_` and `-` starting with a letter,
 * and a default of up to 200 characters without braces or line breaks. Anything else between
 * braces (code, templates for other tools) is left alone.
 */
const VARIABLE = /\{\{\s*([A-Za-z][A-Za-z0-9_-]{0,39})\s*(?:=([^{}\n]{0,200}))?\}\}/g;

/** The variables a prompt body uses, each once, in order of first use. */
export function variablesOf(body: string): PromptVariable[] {
  const seen = new Map<string, PromptVariable>();
  for (const match of body.matchAll(VARIABLE)) {
    const name = match[1] ?? '';
    if (seen.has(name)) continue;
    const fallback = match[2]?.trim();
    seen.set(name, fallback ? { name, default: fallback } : { name });
  }
  return [...seen.values()];
}

export interface FilledPrompt {
  body: string;
  /** Variables left as `{{name}}`: no value given and no default. */
  unfilled: string[];
  /** Given names the prompt doesn't use. */
  unknown: string[];
}

/**
 * Puts values into a prompt's variables, or their defaults. Nothing is stored: the values are the
 * user's, for this one use. Values are inserted as given, never interpreted as patterns.
 */
export function fillPrompt(body: string, values: Record<string, string>): FilledPrompt {
  const names = Object.keys(values);
  if (names.length > PROMPT_LIMITS.fillValues) {
    throw new PromptError(`At most ${String(PROMPT_LIMITS.fillValues)} values.`);
  }
  if (names.some((name) => (values[name] ?? '').length > PROMPT_LIMITS.fillValue)) {
    throw new PromptError(
      `Each value can be at most ${String(PROMPT_LIMITS.fillValue)} characters.`,
    );
  }
  const used = new Set(variablesOf(body).map((v) => v.name));
  const unfilled = new Set<string>();
  const filled = body.replace(VARIABLE, (whole, name: string, fallback: string | undefined) => {
    if (Object.hasOwn(values, name)) return values[name] ?? '';
    if (fallback?.trim()) return fallback.trim();
    unfilled.add(name);
    return whole;
  });
  return {
    body: filled,
    unfilled: [...unfilled],
    unknown: names.filter((name) => !used.has(name)),
  };
}

export class PromptError extends Error {
  override name = 'PromptError';
}

const iso = (seconds: number) => new Date(seconds * 1000).toISOString();

const SHARED_WITH_CALLER =
  'EXISTS (SELECT 1 FROM prompt_shares s WHERE s.prompt_id = p.id AND s.recipient_uid = ?1)';

/** Visible to `uid` (?1): their own, or active and either public or shared with them. */
const VISIBLE = `(p.owner_uid = ?1 OR (p.status = 'active' AND (p.visibility = 'public' OR ${SHARED_WITH_CALLER})))`;

/** Every prompt query: the prompt, its author's handle, and whether it is shared with ?1. */
const COLUMNS = `p.*, pr.handle AS author, ${SHARED_WITH_CALLER} AS shared,
  (SELECT COUNT(*) FROM prompt_shares c WHERE c.prompt_id = p.id AND p.owner_uid = ?1) AS share_count`;
const SELECT = `SELECT ${COLUMNS} FROM prompts p LEFT JOIN profiles pr ON pr.uid = p.owner_uid`;

function toPrompt(row: PromptRow, uid: string): Prompt {
  return {
    id: row.id,
    mine: row.owner_uid === uid,
    title: row.title,
    description: row.description,
    body: row.body,
    tags: JSON.parse(row.tags) as string[],
    models: JSON.parse(row.models) as string[],
    visibility: visibilityOf(row),
    status: row.status,
    copiedFrom: row.copied_from,
    author: row.author,
    sharedWithYou: row.owner_uid !== uid && row.shared === 1,
    shareCount: row.owner_uid === uid ? row.share_count : 0,
    variables: variablesOf(row.body),
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}

function summary(prompt: Prompt): PromptSummary {
  const rest: Partial<Prompt> = { ...prompt };
  delete rest.body;
  return rest as PromptSummary;
}

function cleanList(values: string[] | undefined, max: number, length: number, what: string) {
  const list = [...new Set((values ?? []).map((v) => v.trim()).filter(Boolean))];
  if (list.length > max) throw new PromptError(`At most ${String(max)} ${what}.`);
  if (list.some((v) => v.length > length)) {
    throw new PromptError(`Each of the ${what} can be at most ${String(length)} characters.`);
  }
  return list;
}

function validate(input: PromptInput) {
  const title = input.title.trim();
  if (!title) throw new PromptError('A prompt needs a title.');
  if (title.length > PROMPT_LIMITS.title) {
    throw new PromptError(`The title can be at most ${String(PROMPT_LIMITS.title)} characters.`);
  }
  const description = (input.description ?? '').trim();
  if (description.length > PROMPT_LIMITS.description) {
    throw new PromptError(
      `The description can be at most ${String(PROMPT_LIMITS.description)} characters.`,
    );
  }
  if (!input.body.trim()) throw new PromptError('The prompt is empty.');
  if (new TextEncoder().encode(input.body).length > PROMPT_LIMITS.body) {
    throw new PromptError(`A prompt can be at most ${String(PROMPT_LIMITS.body / 1024)} KB.`);
  }
  return {
    title,
    description,
    body: input.body,
    tags: cleanList(input.tags, PROMPT_LIMITS.tags, PROMPT_LIMITS.tagLength, 'tags'),
    models: cleanList(input.models, PROMPT_LIMITS.models, PROMPT_LIMITS.modelLength, 'models'),
  };
}

/** Words → an FTS5 query that matches all of them, with no FTS syntax from the user. */
export function ftsQuery(text: string): string | null {
  const words = text.match(/[\p{L}\p{N}_]+/gu) ?? [];
  if (words.length === 0) return null;
  return words
    .slice(0, 12)
    .map((word) => `"${word}"*`)
    .join(' ');
}

/** mine: your own. public: public prompts. shared: others' prompts shared with you. all. */
export type SearchScope = 'mine' | 'public' | 'shared' | 'all';

/** Search options shared by prompts and skills, the MCP tools and the API. */
export interface SearchOptions {
  query?: string | undefined;
  /** Only items with this tag (exact, case-insensitive). */
  tag?: string | undefined;
  /** At most this many (1–50, default 20). */
  limit?: number | undefined;
  /** Skip this many: the cursor of the previous page. */
  offset?: number | undefined;
}

/** A page size and offset within bounds. */
export function pageOf(options: SearchOptions): { limit: number; offset: number } {
  const limit = Math.min(Math.max(Math.trunc(options.limit ?? PROMPT_LIMITS.searchResults), 1), 50);
  const offset = Math.min(Math.max(Math.trunc(options.offset ?? 0), 0), 10_000);
  return { limit, offset };
}

/** A page of results, and where the next one starts if there is one. */
export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

/** The opaque cursor of the page after `offset + limit`. */
export const cursorAfter = (offset: number, limit: number) => String(offset + limit);

/** A cursor back into an offset; anything else starts from the beginning. */
export function offsetOf(cursor: string | undefined | null): number {
  const n = Number(cursor);
  return Number.isInteger(n) && n > 0 ? n : 0;
}

export async function searchPrompts(
  db: D1Database,
  uid: string,
  options: SearchOptions & { scope: SearchScope },
  meaning: SearchDeps | null = null,
): Promise<PromptSummary[]> {
  return (await searchPromptPage(db, uid, options, meaning)).items;
}

/**
 * A page of prompts the caller can see. With words to look for and search by meaning available
 * (docs/DESIGN.md §4.6), prompts that contain the words and prompts that mean something close
 * come merged; otherwise, or if that fails, only those containing the words.
 */
export async function searchPromptPage(
  db: D1Database,
  uid: string,
  options: SearchOptions & { scope: SearchScope },
  meaning: SearchDeps | null = null,
): Promise<Page<PromptSummary>> {
  const where = [VISIBLE];
  if (options.scope === 'mine') where.push('p.owner_uid = ?1');
  if (options.scope === 'public') where.push(`p.visibility = 'public' AND p.status = 'active'`);
  if (options.scope === 'shared') where.push(`p.owner_uid <> ?1 AND ${SHARED_WITH_CALLER}`);
  return findPrompts(db, uid, where.join(' AND '), options, meaning, reachesFor(options.scope));
}

/** Prompts matching `base` (which may use ?1, the caller), searched as searchPromptPage says. */
async function findPrompts(
  db: D1Database,
  uid: string,
  base: string,
  options: SearchOptions,
  meaning: SearchDeps | null,
  reaches: Reach[],
): Promise<Page<PromptSummary>> {
  const tag = options.tag?.trim().toLowerCase();
  const tagParams = tag ? [tag] : [];
  // The tag's parameter comes after the caller (?1) and, if any, the words or IDs (?2).
  const withTag = (n: number) =>
    tag
      ? `${base} AND EXISTS (SELECT 1 FROM json_each(p.tags) t WHERE lower(t.value) = ?${String(n)})`
      : base;
  const where = withTag(3);
  const match = options.query ? ftsQuery(options.query) : null;
  const { limit, offset } = pageOf(options);
  if (searchesBothWays(meaning, options.query, offset, limit)) {
    // What the index answered, for noteSearch (set inside `meaning`).
    const seen: { last: MeaningResult | null } = { last: null };
    try {
      const page = await bothWays({
        offset,
        limit,
        words: async () => {
          if (!match) return [];
          const { results } = await db
            .prepare(
              `SELECT p.id FROM prompts_fts f JOIN prompts p ON p.rowid = f.rowid
               WHERE prompts_fts MATCH ?2 AND ${where}
               ORDER BY bm25(prompts_fts), p.updated_at DESC LIMIT ${String(SEARCH.window)}`,
            )
            .bind(uid, match, ...tagParams)
            .all<{ id: string }>();
          return results.map((r) => r.id);
        },
        meaning: async () => {
          seen.last = await meaningRanked(meaning, 'prompt', options.query ?? '', reaches, uid);
          return seen.last.ids;
        },
        visible: async (ids) => {
          const { results } = await db
            .prepare(`${SELECT} WHERE p.id IN (SELECT value FROM json_each(?2)) AND ${where}`)
            .bind(uid, JSON.stringify(ids), ...tagParams)
            .all<PromptRow>();
          return new Map(results.map((row) => [row.id, summary(toPrompt(row, uid))]));
        },
      });
      if (seen.last) await noteSearch(db, meaning, { ok: true, ...seen.last });
      return { items: page.items, nextCursor: page.more ? cursorAfter(offset, limit) : null };
    } catch (error) {
      // Workers AI or the index failed: words only, below.
      await noteSearch(db, meaning, { ok: false, error });
    }
  }
  // One more than asked: whether there is a next page.
  const window = `LIMIT ${String(limit + 1)} OFFSET ${String(offset)}`;
  const sql = match
    ? `SELECT ${COLUMNS} FROM prompts_fts f JOIN prompts p ON p.rowid = f.rowid
       LEFT JOIN profiles pr ON pr.uid = p.owner_uid
       WHERE prompts_fts MATCH ?2 AND ${where}
       ORDER BY bm25(prompts_fts), p.updated_at DESC ${window}`
    : `${SELECT} WHERE ${withTag(2)}
       ORDER BY p.updated_at DESC ${window}`;
  const { results } = await db
    .prepare(sql)
    .bind(...[uid, ...(match ? [match] : []), ...tagParams])
    .all<PromptRow>();
  return {
    items: results.slice(0, limit).map((row) => summary(toPrompt(row, uid))),
    nextCursor: results.length > limit ? cursorAfter(offset, limit) : null,
  };
}

/** The caller's own tags, with how many of their prompts and skills carry each. */
export async function listTags(
  db: D1Database,
  uid: string,
): Promise<{ tag: string; prompts: number; skills: number }[]> {
  const { results } = await db
    .prepare(
      `SELECT tag, SUM(prompt) AS prompts, SUM(skill) AS skills FROM (
         SELECT lower(t.value) AS tag, 1 AS prompt, 0 AS skill FROM prompts p, json_each(p.tags) t
           WHERE p.owner_uid = ?1
         UNION ALL
         SELECT lower(t.value), 0, 1 FROM skills k, json_each(k.tags) t WHERE k.owner_uid = ?1)
       GROUP BY tag ORDER BY prompts + skills DESC, tag LIMIT 500`,
    )
    .bind(uid)
    .all<{ tag: string; prompts: number; skills: number }>();
  return results;
}

/** Someone not signed in: active prompts public on the web, and nothing else. */
const ON_THE_WEB = `p.visibility = 'public' AND p.audience = 'web' AND p.status = 'active'`;

/** A prompt anyone may read, signed in or not; null for every other prompt. */
export async function getWebPrompt(db: D1Database, id: string): Promise<Prompt | null> {
  const row = await db
    .prepare(`${SELECT} WHERE p.id = ?2 AND ${ON_THE_WEB}`)
    .bind('', id)
    .first<PromptRow>();
  return row ? toPrompt(row, '') : null;
}

/**
 * Prompts public on the web, newest first or matching the words (and, where search by meaning is
 * available, their meaning), for someone not signed in.
 */
export async function searchWebPrompts(
  db: D1Database,
  query: string | undefined,
  meaning: SearchDeps | null = null,
): Promise<PromptSummary[]> {
  return (await findPrompts(db, '', ON_THE_WEB, { query }, meaning, ['web'])).items;
}

/** IDs and change times of the prompts public on the web, for the sitemap. */
export async function webPromptIds(
  db: D1Database,
  limit: number,
): Promise<{ id: string; updatedAt: number }[]> {
  const { results } = await db
    .prepare(
      `SELECT p.id, p.updated_at FROM prompts p WHERE ${ON_THE_WEB} ORDER BY p.updated_at DESC LIMIT ?`,
    )
    .bind(limit)
    .all<{ id: string; updated_at: number }>();
  return results.map((r) => ({ id: r.id, updatedAt: r.updated_at }));
}

export async function getPrompt(db: D1Database, uid: string, id: string): Promise<Prompt | null> {
  const row = await db
    .prepare(`${SELECT} WHERE p.id = ?2 AND ${VISIBLE}`)
    .bind(uid, id)
    .first<PromptRow>();
  return row ? toPrompt(row, uid) : null;
}

async function ownCount(db: D1Database, uid: string): Promise<number> {
  const row = await db
    .prepare('SELECT COUNT(*) AS n FROM prompts WHERE owner_uid = ?')
    .bind(uid)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

export async function savePrompt(
  db: D1Database,
  uid: string,
  now: number,
  input: PromptInput,
  copiedFrom: string | null = null,
): Promise<Prompt> {
  const clean = validate(input);
  if ((await ownCount(db, uid)) >= PROMPT_LIMITS.perUser) {
    throw new PromptError(
      `You have ${String(PROMPT_LIMITS.perUser)} prompts, the most one account can keep. Delete some first.`,
    );
  }
  const id = crypto.randomUUID();
  await db
    .prepare(
      `INSERT INTO prompts (id, owner_uid, title, description, body, tags, models, copied_from, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      uid,
      clean.title,
      clean.description,
      clean.body,
      JSON.stringify(clean.tags),
      JSON.stringify(clean.models),
      copiedFrom,
      now,
      now,
    )
    .run();
  const saved = await getPrompt(db, uid, id);
  if (!saved) throw new Error('prompt vanished after insert');
  return saved;
}

/** Changes only the fields given. Only the owner can change a prompt. */
export async function updatePrompt(
  db: D1Database,
  uid: string,
  now: number,
  id: string,
  patch: { [K in keyof PromptInput]?: PromptInput[K] | undefined },
): Promise<Prompt | null> {
  const current = await getPrompt(db, uid, id);
  if (!current?.mine) return null;
  const clean = validate({
    title: patch.title ?? current.title,
    description: patch.description ?? current.description,
    body: patch.body ?? current.body,
    tags: patch.tags ?? current.tags,
    models: patch.models ?? current.models,
  });
  const tags = JSON.stringify(clean.tags);
  const models = JSON.stringify(clean.models);
  const changed =
    clean.title !== current.title ||
    clean.description !== current.description ||
    clean.body !== current.body ||
    tags !== JSON.stringify(current.tags) ||
    models !== JSON.stringify(current.models);
  const update = db
    .prepare(
      `UPDATE prompts SET title = ?, description = ?, body = ?, tags = ?, models = ?, updated_at = ?
       WHERE id = ? AND owner_uid = ?`,
    )
    .bind(clean.title, clean.description, clean.body, tags, models, now, id, uid);
  if (!changed) {
    await update.run();
    return getPrompt(db, uid, id);
  }
  // The content as it was becomes a version, in the same batch as the change (§4.3).
  await db.batch([
    db
      .prepare(
        `INSERT INTO prompt_versions (id, prompt_id, owner_uid, title, description, body, tags, models, saved_at, replaced_at)
         SELECT ?, id, owner_uid, title, description, body, tags, models, updated_at, ?
         FROM prompts WHERE id = ? AND owner_uid = ?`,
      )
      .bind(crypto.randomUUID(), now, id, uid),
    update,
    db
      .prepare(
        `DELETE FROM prompt_versions WHERE prompt_id = ?1 AND id NOT IN (
           SELECT id FROM prompt_versions WHERE prompt_id = ?1
           ORDER BY replaced_at DESC, rowid DESC LIMIT ?2)`,
      )
      .bind(id, PROMPT_LIMITS.versions),
  ]);
  return getPrompt(db, uid, id);
}

export interface PromptVersion {
  id: string;
  title: string;
  description: string;
  body: string;
  tags: string[];
  models: string[];
  variables: PromptVariable[];
  /** When this content was saved. */
  savedAt: string;
  /** When a change replaced it. */
  replacedAt: string;
}

export type PromptVersionSummary = Omit<PromptVersion, 'body' | 'description' | 'variables'> & {
  /** Size of the body in characters, to tell versions apart at a glance. */
  length: number;
};

interface VersionRow {
  id: string;
  title: string;
  description: string;
  body: string;
  tags: string;
  models: string;
  saved_at: number;
  replaced_at: number;
}

function toVersion(row: VersionRow): PromptVersion {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    body: row.body,
    tags: JSON.parse(row.tags) as string[],
    models: JSON.parse(row.models) as string[],
    variables: variablesOf(row.body),
    savedAt: iso(row.saved_at),
    replacedAt: iso(row.replaced_at),
  };
}

/** Earlier versions of one of the caller's prompts, newest first, without their text. */
export async function listPromptVersions(
  db: D1Database,
  uid: string,
  id: string,
): Promise<PromptVersionSummary[] | null> {
  const versions = await promptVersions(db, uid, id);
  return (
    versions?.map((version) => ({
      id: version.id,
      title: version.title,
      tags: version.tags,
      models: version.models,
      length: version.body.length,
      savedAt: version.savedAt,
      replacedAt: version.replacedAt,
    })) ?? null
  );
}

/** Earlier versions of one of the caller's prompts, newest first. Null if it isn't theirs. */
export async function promptVersions(
  db: D1Database,
  uid: string,
  id: string,
): Promise<PromptVersion[] | null> {
  const owned = await db
    .prepare('SELECT 1 FROM prompts WHERE id = ? AND owner_uid = ?')
    .bind(id, uid)
    .first();
  if (!owned) return null;
  const { results } = await db
    .prepare(
      `SELECT * FROM prompt_versions WHERE prompt_id = ? AND owner_uid = ?
       ORDER BY replaced_at DESC, rowid DESC`,
    )
    .bind(id, uid)
    .all<VersionRow>();
  return results.map(toVersion);
}

/** One earlier version of one of the caller's prompts. */
export async function getPromptVersion(
  db: D1Database,
  uid: string,
  id: string,
  versionId: string,
): Promise<PromptVersion | null> {
  const row = await db
    .prepare('SELECT * FROM prompt_versions WHERE id = ? AND prompt_id = ? AND owner_uid = ?')
    .bind(versionId, id, uid)
    .first<VersionRow>();
  return row ? toVersion(row) : null;
}

/**
 * Makes an earlier version the current content. The content it replaces becomes a version in
 * turn, so restoring can itself be undone.
 */
export async function restorePromptVersion(
  db: D1Database,
  uid: string,
  now: number,
  id: string,
  versionId: string,
): Promise<Prompt | null> {
  const version = await getPromptVersion(db, uid, id, versionId);
  if (!version) return null;
  return updatePrompt(db, uid, now, id, {
    title: version.title,
    description: version.description,
    body: version.body,
    tags: version.tags,
    models: version.models,
  });
}

export async function unpublishPrompt(
  db: D1Database,
  uid: string,
  now: number,
  id: string,
): Promise<boolean> {
  const { meta } = await db
    .prepare(
      `UPDATE prompts SET visibility = 'private', audience = 'users', published_at = NULL, updated_at = ?
       WHERE id = ? AND owner_uid = ?`,
    )
    .bind(now, id, uid)
    .run();
  return meta.changes > 0;
}

export async function deletePrompt(db: D1Database, uid: string, id: string): Promise<boolean> {
  const [, deleted] = await db.batch([
    db.prepare('DELETE FROM prompt_shares WHERE prompt_id = ? AND owner_uid = ?').bind(id, uid),
    db.prepare('DELETE FROM prompts WHERE id = ? AND owner_uid = ?').bind(id, uid),
    db.prepare('DELETE FROM prompt_versions WHERE prompt_id = ? AND owner_uid = ?').bind(id, uid),
  ]);
  return (deleted?.meta.changes ?? 0) > 0;
}

/** A private copy of a prompt the caller can see (public or shared), owned by the caller. */
export async function copyPrompt(
  db: D1Database,
  uid: string,
  now: number,
  id: string,
): Promise<Prompt | null> {
  const source = await getPrompt(db, uid, id);
  if (!source) return null;
  return savePrompt(db, uid, now, source, source.id);
}

export class PublishError extends PromptError {
  override name = 'PublishError';
}

/**
 * Whether the caller may publish: a handle (shown as the author) and publishing not suspended by
 * moderation. Throws the reason if not. Shared by prompts and skills.
 */
export async function checkCanPublish(
  db: D1Database,
  uid: string,
  now: number,
  handle: string | null,
): Promise<void> {
  if (!handle) throw new PublishError('Choose a handle first: it is shown as the author.');
  const suspended = await db
    .prepare('SELECT publishing_suspended_until AS until FROM profiles WHERE uid = ?')
    .bind(uid)
    .first<{ until: number | null }>();
  if (suspended?.until && suspended.until > now) {
    throw new PublishError(
      `Moderation suspended your publishing until ${new Date(suspended.until * 1000).toISOString().slice(0, 10)}. See your account page for the reasons.`,
    );
  }
}

/**
 * Makes one of the caller's prompts public: to every signed-in 2earl user (`users`), or to anyone
 * on the web (`web`, §4.5). Also moves a public prompt from one to the other. Only from the
 * website, after a preview (DESIGN D7); never offered to assistants. Needs a handle, an active
 * prompt, and publishing not suspended by moderation.
 */
export async function publishPrompt(
  db: D1Database,
  uid: string,
  now: number,
  id: string,
  audience: Audience,
): Promise<Prompt | null> {
  const prompt = await getPrompt(db, uid, id);
  if (!prompt?.mine) return null;
  await checkCanPublish(db, uid, now, prompt.author);
  if (prompt.status !== 'active') {
    throw new PublishError('This prompt was restricted by moderation and can’t be made public.');
  }
  if (prompt.visibility === audience) return prompt;
  await db
    .prepare(
      `UPDATE prompts SET visibility = 'public', audience = ?,
         published_at = CASE WHEN visibility = 'public' THEN published_at ELSE ? END, updated_at = ?
       WHERE id = ? AND owner_uid = ? AND status = 'active'`,
    )
    .bind(audience, now, now, id, uid)
    .run();
  return getPrompt(db, uid, id);
}

export { isPublic };

/**
 * The caller's own prompts as entries in the assistant's prompt menu (§4.4): newest first, at
 * most `MENU_PROMPTS`. Only their own: a prompt picked from the menu is sent as the user's own
 * message, so text another user wrote never goes there.
 */
export const MENU_PROMPTS = 50;

export async function menuPrompts(db: D1Database, uid: string): Promise<Prompt[]> {
  const { results } = await db
    .prepare(`${SELECT} WHERE p.owner_uid = ?1 ORDER BY p.updated_at DESC LIMIT ?2`)
    .bind(uid, MENU_PROMPTS)
    .all<PromptRow>();
  return results.map((row) => toPrompt(row, uid));
}

/** One of the caller's own prompts by the start of its ID (the menu's short form). */
export async function ownPromptByPrefix(
  db: D1Database,
  uid: string,
  prefix: string,
): Promise<Prompt | null> {
  if (!/^[0-9a-f-]{8,36}$/.test(prefix)) return null;
  const { results } = await db
    .prepare(`${SELECT} WHERE p.owner_uid = ?1 AND p.id LIKE ?2 LIMIT 2`)
    .bind(uid, `${prefix}%`)
    .all<PromptRow>();
  return results.length === 1 && results[0] ? toPrompt(results[0], uid) : null;
}
