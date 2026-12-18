import {
  PromptError,
  PublishError,
  checkCanPublish,
  cursorAfter,
  ftsQuery,
  pageOf,
  type Page,
  type SearchOptions,
} from './prompts';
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
import { visibilityOf, type Audience, type Visibility } from './visibility';

/**
 * Skills (docs/DESIGN.md §4b): instructions an agent loads when a task calls for them, in the
 * Agent Skills format (agentskills.io): a `name`, a `description` that says what the skill does
 * and when to use it, and a Markdown body. Together they are one SKILL.md file.
 *
 * Visibility, sharing and moderation work as for prompts (§4.1, §4.5, §8): a skill is visible to
 * its owner always; while it is active, to every 2earl user if it is public, to anyone if it is
 * public on the web, and to the people it is shared with. "Not found" covers both missing and not
 * visible.
 */

export const SKILL_LIMITS = {
  /** agentskills.io: 1 to 64 characters. */
  name: 64,
  /** agentskills.io: 1 to 1024 characters. */
  description: 1_024,
  body: 64 * 1024,
  tags: 10,
  tagLength: 40,
  perUser: 500,
  searchResults: 20,
  /** Earlier versions kept per skill, as for prompts (§4.3). */
  versions: 10,
} as const;

export interface SkillInput {
  name: string;
  description: string;
  body: string;
  tags?: string[] | undefined;
}

interface SkillRow {
  id: string;
  owner_uid: string;
  name: string;
  description: string;
  body: string;
  tags: string;
  visibility: 'private' | 'public';
  audience: 'users' | 'web';
  status: 'active' | 'restricted' | 'removed';
  copied_from: string | null;
  created_at: number;
  updated_at: number;
  author: string | null;
  shared: number;
  share_count: number;
}

export interface Skill {
  id: string;
  mine: boolean;
  name: string;
  description: string;
  body: string;
  tags: string[];
  /** private (you and the people you shared it with), users (signed-in 2earl users), web. */
  visibility: Visibility;
  status: 'active' | 'restricted' | 'removed';
  copiedFrom: string | null;
  author: string | null;
  sharedWithYou: boolean;
  shareCount: number;
  createdAt: string;
  updatedAt: string;
}

export type SkillSummary = Omit<Skill, 'body'>;

/** Errors a person can act on. A kind of PromptError, so every handler of those shows them too. */
export class SkillError extends PromptError {
  override name = 'SkillError';
}

const iso = (seconds: number) => new Date(seconds * 1000).toISOString();

const SHARED_WITH_CALLER =
  'EXISTS (SELECT 1 FROM skill_shares s WHERE s.skill_id = k.id AND s.recipient_uid = ?1)';
const VISIBLE = `(k.owner_uid = ?1 OR (k.status = 'active' AND (k.visibility = 'public' OR ${SHARED_WITH_CALLER})))`;
const ON_THE_WEB = `k.visibility = 'public' AND k.audience = 'web' AND k.status = 'active'`;
const COLUMNS = `k.*, pr.handle AS author, ${SHARED_WITH_CALLER} AS shared,
  (SELECT COUNT(*) FROM skill_shares c WHERE c.skill_id = k.id AND k.owner_uid = ?1) AS share_count`;
const SELECT = `SELECT ${COLUMNS} FROM skills k LEFT JOIN profiles pr ON pr.uid = k.owner_uid`;

function toSkill(row: SkillRow, uid: string): Skill {
  return {
    id: row.id,
    mine: uid !== '' && row.owner_uid === uid,
    name: row.name,
    description: row.description,
    body: row.body,
    tags: JSON.parse(row.tags) as string[],
    visibility: visibilityOf(row),
    status: row.status,
    copiedFrom: row.copied_from,
    author: row.author,
    sharedWithYou: row.owner_uid !== uid && row.shared === 1,
    shareCount: row.owner_uid === uid ? row.share_count : 0,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}

function summary(skill: Skill): SkillSummary {
  const rest: Partial<Skill> = { ...skill };
  delete rest.body;
  return rest as SkillSummary;
}

/**
 * agentskills.io: lowercase letters, digits and hyphens; no hyphen first, last or twice in a row.
 * Names with "anthropic" or "claude" are refused, because Claude refuses to load them.
 */
export function nameProblem(name: string): string | null {
  if (!name) return 'A skill needs a name.';
  if (name.length > SKILL_LIMITS.name)
    return `The name can be at most ${String(SKILL_LIMITS.name)} characters.`;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name))
    return 'Use lowercase letters, digits and single hyphens for the name, e.g. release-notes.';
  if (/anthropic|claude/.test(name))
    return 'Names with “anthropic” or “claude” can’t be loaded by Claude. Choose another.';
  return null;
}

/** A name from any text: "Release Notes!" → "release-notes". */
export function toSkillName(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SKILL_LIMITS.name)
    .replace(/-+$/, '');
}

/** One `key: value` line of a SKILL.md header, quotes removed. */
function headerValue(header: string, key: string): string | null {
  const line = new RegExp(`^${key}:[ \\t]*(.*)$`, 'm').exec(header)?.[1]?.trim();
  if (line === undefined) return null;
  if (line.startsWith('"') && line.endsWith('"') && line.length >= 2) {
    try {
      return JSON.parse(line) as string;
    } catch {
      return line.slice(1, -1);
    }
  }
  if (line.startsWith("'") && line.endsWith("'") && line.length >= 2)
    return line.slice(1, -1).replace(/''/g, "'");
  return line;
}

/**
 * A pasted SKILL.md: the name and description from its header, and the body after it. Other
 * header fields are dropped. Text without a header is all body.
 */
export function parseSkillMd(text: string): {
  name: string | null;
  description: string | null;
  body: string;
} {
  const normalised = text.replace(/\r\n/g, '\n');
  const header = /^---\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(normalised);
  if (!header) return { name: null, description: null, body: text };
  const fields = header[1] ?? '';
  return {
    name: headerValue(fields, 'name'),
    description: headerValue(fields, 'description'),
    body: normalised.slice(header[0].length).replace(/^\n+/, ''),
  };
}

/** The skill as one SKILL.md file: what an agent loads. */
export function skillMd(skill: Pick<Skill, 'name' | 'description' | 'body'>): string {
  // A JSON string is a valid YAML double-quoted scalar, whatever the description holds.
  return `---\nname: ${skill.name}\ndescription: ${JSON.stringify(skill.description)}\n---\n\n${skill.body.replace(/^\n+/, '')}${skill.body.endsWith('\n') ? '' : '\n'}`;
}

function cleanTags(values: string[] | undefined): string[] {
  const list = [...new Set((values ?? []).map((v) => v.trim()).filter(Boolean))];
  if (list.length > SKILL_LIMITS.tags)
    throw new SkillError(`At most ${String(SKILL_LIMITS.tags)} tags.`);
  if (list.some((v) => v.length > SKILL_LIMITS.tagLength))
    throw new SkillError(`Each tag can be at most ${String(SKILL_LIMITS.tagLength)} characters.`);
  return list;
}

/** Checks a skill. A body that starts with a SKILL.md header fills an empty name or description. */
export function validateSkill(input: SkillInput) {
  const pasted = parseSkillMd(input.body);
  const name = (input.name.trim() || pasted.name?.trim() || '').toLowerCase();
  const description = (input.description.trim() || pasted.description?.trim() || '').replace(
    /\s+/g,
    ' ',
  );
  const body = pasted.body;
  const problem = nameProblem(name);
  if (problem) throw new SkillError(problem);
  if (!description)
    throw new SkillError('A skill needs a description: what it does and when to use it.');
  if (description.length > SKILL_LIMITS.description) {
    throw new SkillError(
      `The description can be at most ${String(SKILL_LIMITS.description)} characters.`,
    );
  }
  if (/[<>]/.test(description))
    throw new SkillError('The description can’t contain < or >: agents read it as markup.');
  if (!body.trim()) throw new SkillError('The instructions are empty.');
  if (new TextEncoder().encode(body).length > SKILL_LIMITS.body) {
    throw new SkillError(`A skill can be at most ${String(SKILL_LIMITS.body / 1024)} KB.`);
  }
  return { name, description, body, tags: cleanTags(input.tags) };
}

export type SkillScope = 'mine' | 'public' | 'shared' | 'all';

export async function searchSkills(
  db: D1Database,
  uid: string,
  options: SearchOptions & { scope: SkillScope },
  meaning: SearchDeps | null = null,
): Promise<SkillSummary[]> {
  return (await searchSkillPage(db, uid, options, meaning)).items;
}

/** A page of skills the caller can see, searched as searchPromptPage says (docs/DESIGN.md §4.6). */
export function searchSkillPage(
  db: D1Database,
  uid: string,
  options: SearchOptions & { scope: SkillScope },
  meaning: SearchDeps | null = null,
): Promise<Page<SkillSummary>> {
  const where = [VISIBLE];
  if (options.scope === 'mine') where.push('k.owner_uid = ?1');
  if (options.scope === 'public') where.push(`k.visibility = 'public' AND k.status = 'active'`);
  if (options.scope === 'shared') where.push(`k.owner_uid <> ?1 AND ${SHARED_WITH_CALLER}`);
  return find(db, uid, where.join(' AND '), options, meaning, reachesFor(options.scope));
}

async function find(
  db: D1Database,
  uid: string,
  base: string,
  options: SearchOptions,
  meaning: SearchDeps | null,
  reaches: Reach[],
): Promise<Page<SkillSummary>> {
  const tag = options.tag?.trim().toLowerCase();
  const tagParams = tag ? [tag] : [];
  // The tag's parameter comes after the caller (?1) and, if any, the words or IDs (?2).
  const withTag = (n: number) =>
    tag
      ? `${base} AND EXISTS (SELECT 1 FROM json_each(k.tags) t WHERE lower(t.value) = ?${String(n)})`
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
              `SELECT k.id FROM skills_fts f JOIN skills k ON k.rowid = f.rowid
               WHERE skills_fts MATCH ?2 AND ${where}
               ORDER BY bm25(skills_fts), k.updated_at DESC LIMIT ${String(SEARCH.window)}`,
            )
            .bind(uid, match, ...tagParams)
            .all<{ id: string }>();
          return results.map((r) => r.id);
        },
        meaning: async () => {
          seen.last = await meaningRanked(meaning, 'skill', options.query ?? '', reaches, uid);
          return seen.last.ids;
        },
        visible: async (ids) => {
          const { results } = await db
            .prepare(`${SELECT} WHERE k.id IN (SELECT value FROM json_each(?2)) AND ${where}`)
            .bind(uid, JSON.stringify(ids), ...tagParams)
            .all<SkillRow>();
          return new Map(results.map((row) => [row.id, summary(toSkill(row, uid))]));
        },
      });
      if (seen.last) await noteSearch(db, meaning, { ok: true, ...seen.last });
      return { items: page.items, nextCursor: page.more ? cursorAfter(offset, limit) : null };
    } catch (error) {
      // Workers AI or the index failed: words only, below.
      await noteSearch(db, meaning, { ok: false, error });
    }
  }
  const window = `LIMIT ${String(limit + 1)} OFFSET ${String(offset)}`;
  const sql = match
    ? `SELECT ${COLUMNS} FROM skills_fts f JOIN skills k ON k.rowid = f.rowid
       LEFT JOIN profiles pr ON pr.uid = k.owner_uid
       WHERE skills_fts MATCH ?2 AND ${where}
       ORDER BY bm25(skills_fts), k.updated_at DESC ${window}`
    : `${SELECT} WHERE ${withTag(2)} ORDER BY k.updated_at DESC ${window}`;
  const { results } = await db
    .prepare(sql)
    .bind(...[uid, ...(match ? [match] : []), ...tagParams])
    .all<SkillRow>();
  return {
    items: results.slice(0, limit).map((row) => summary(toSkill(row, uid))),
    nextCursor: results.length > limit ? cursorAfter(offset, limit) : null,
  };
}

/** Skills public on the web, for someone not signed in (by meaning too, where available). */
export async function searchWebSkills(
  db: D1Database,
  query: string | undefined,
  meaning: SearchDeps | null = null,
) {
  return (await find(db, '', ON_THE_WEB, { query }, meaning, ['web'])).items;
}

/** One of the caller's own skills by its name (names are unique per owner). */
export async function ownSkillByName(
  db: D1Database,
  uid: string,
  name: string,
): Promise<Skill | null> {
  const row = await db
    .prepare(`${SELECT} WHERE k.owner_uid = ?1 AND k.name = ?2`)
    .bind(uid, name.trim().toLowerCase())
    .first<SkillRow>();
  return row ? toSkill(row, uid) : null;
}

export async function getSkill(db: D1Database, uid: string, id: string): Promise<Skill | null> {
  const row = await db
    .prepare(`${SELECT} WHERE k.id = ?2 AND ${VISIBLE}`)
    .bind(uid, id)
    .first<SkillRow>();
  return row ? toSkill(row, uid) : null;
}

/** A skill anyone may read, signed in or not; null for every other skill. */
export async function getWebSkill(db: D1Database, id: string): Promise<Skill | null> {
  const row = await db
    .prepare(`${SELECT} WHERE k.id = ?2 AND ${ON_THE_WEB}`)
    .bind('', id)
    .first<SkillRow>();
  return row ? toSkill(row, '') : null;
}

/** IDs and change times of the skills public on the web, for the sitemap. */
export async function webSkillIds(
  db: D1Database,
  limit: number,
): Promise<{ id: string; updatedAt: number }[]> {
  const { results } = await db
    .prepare(
      `SELECT k.id, k.updated_at FROM skills k WHERE ${ON_THE_WEB} ORDER BY k.updated_at DESC LIMIT ?`,
    )
    .bind(limit)
    .all<{ id: string; updated_at: number }>();
  return results.map((r) => ({ id: r.id, updatedAt: r.updated_at }));
}

async function nameTaken(db: D1Database, uid: string, name: string, except = ''): Promise<boolean> {
  const row = await db
    .prepare('SELECT 1 AS yes FROM skills WHERE owner_uid = ? AND name = ? AND id <> ?')
    .bind(uid, name, except)
    .first();
  return row !== null;
}

export async function saveSkill(
  db: D1Database,
  uid: string,
  now: number,
  input: SkillInput,
  copiedFrom: string | null = null,
): Promise<Skill> {
  const clean = validateSkill(input);
  const count = await db
    .prepare('SELECT COUNT(*) AS n FROM skills WHERE owner_uid = ?')
    .bind(uid)
    .first<{ n: number }>();
  if ((count?.n ?? 0) >= SKILL_LIMITS.perUser) {
    throw new SkillError(
      `You have ${String(SKILL_LIMITS.perUser)} skills, the most one account can keep. Delete some first.`,
    );
  }
  if (await nameTaken(db, uid, clean.name)) {
    throw new SkillError(`You already have a skill named ${clean.name}. Choose another name.`);
  }
  const id = crypto.randomUUID();
  await db
    .prepare(
      `INSERT INTO skills (id, owner_uid, name, description, body, tags, copied_from, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      uid,
      clean.name,
      clean.description,
      clean.body,
      JSON.stringify(clean.tags),
      copiedFrom,
      now,
      now,
    )
    .run();
  const saved = await getSkill(db, uid, id);
  if (!saved) throw new Error('skill vanished after insert');
  return saved;
}

/** Changes only the fields given. Only the owner can change a skill. */
export async function updateSkill(
  db: D1Database,
  uid: string,
  now: number,
  id: string,
  patch: { [K in keyof SkillInput]?: SkillInput[K] | undefined },
): Promise<Skill | null> {
  const current = await getSkill(db, uid, id);
  if (!current?.mine) return null;
  const clean = validateSkill({
    name: patch.name ?? current.name,
    description: patch.description ?? current.description,
    body: patch.body ?? current.body,
    tags: patch.tags ?? current.tags,
  });
  if (clean.name !== current.name && (await nameTaken(db, uid, clean.name, id))) {
    throw new SkillError(`You already have a skill named ${clean.name}. Choose another name.`);
  }
  const tags = JSON.stringify(clean.tags);
  const update = db
    .prepare(
      `UPDATE skills SET name = ?, description = ?, body = ?, tags = ?, updated_at = ?
       WHERE id = ? AND owner_uid = ?`,
    )
    .bind(clean.name, clean.description, clean.body, tags, now, id, uid);
  const changed =
    clean.name !== current.name ||
    clean.description !== current.description ||
    clean.body !== current.body ||
    tags !== JSON.stringify(current.tags);
  if (!changed) {
    await update.run();
    return getSkill(db, uid, id);
  }
  // The content as it was becomes a version, in the same batch as the change (§4.3).
  await db.batch([
    db
      .prepare(
        `INSERT INTO skill_versions (id, skill_id, owner_uid, name, description, body, tags, saved_at, replaced_at)
         SELECT ?, id, owner_uid, name, description, body, tags, updated_at, ?
         FROM skills WHERE id = ? AND owner_uid = ?`,
      )
      .bind(crypto.randomUUID(), now, id, uid),
    update,
    db
      .prepare(
        `DELETE FROM skill_versions WHERE skill_id = ?1 AND id NOT IN (
           SELECT id FROM skill_versions WHERE skill_id = ?1
           ORDER BY replaced_at DESC, rowid DESC LIMIT ?2)`,
      )
      .bind(id, SKILL_LIMITS.versions),
  ]);
  return getSkill(db, uid, id);
}

export interface SkillVersion {
  id: string;
  name: string;
  description: string;
  body: string;
  tags: string[];
  /** When this content was saved. */
  savedAt: string;
  /** When a change replaced it. */
  replacedAt: string;
}

interface SkillVersionRow {
  id: string;
  name: string;
  description: string;
  body: string;
  tags: string;
  saved_at: number;
  replaced_at: number;
}

const toVersion = (row: SkillVersionRow): SkillVersion => ({
  id: row.id,
  name: row.name,
  description: row.description,
  body: row.body,
  tags: JSON.parse(row.tags) as string[],
  savedAt: iso(row.saved_at),
  replacedAt: iso(row.replaced_at),
});

/** Earlier versions of one of the caller's skills, newest first. Null if it isn't theirs. */
export async function skillVersions(
  db: D1Database,
  uid: string,
  id: string,
): Promise<SkillVersion[] | null> {
  const owned = await db
    .prepare('SELECT 1 FROM skills WHERE id = ? AND owner_uid = ?')
    .bind(id, uid)
    .first();
  if (!owned) return null;
  const { results } = await db
    .prepare(
      `SELECT * FROM skill_versions WHERE skill_id = ? AND owner_uid = ?
       ORDER BY replaced_at DESC, rowid DESC`,
    )
    .bind(id, uid)
    .all<SkillVersionRow>();
  return results.map(toVersion);
}

/** The same, without their text: what an assistant lists first. */
export async function listSkillVersions(db: D1Database, uid: string, id: string) {
  const versions = await skillVersions(db, uid, id);
  return (
    versions?.map((v) => ({
      id: v.id,
      name: v.name,
      tags: v.tags,
      length: v.body.length,
      savedAt: v.savedAt,
      replacedAt: v.replacedAt,
    })) ?? null
  );
}

export async function getSkillVersion(
  db: D1Database,
  uid: string,
  id: string,
  versionId: string,
): Promise<SkillVersion | null> {
  const row = await db
    .prepare('SELECT * FROM skill_versions WHERE id = ? AND skill_id = ? AND owner_uid = ?')
    .bind(versionId, id, uid)
    .first<SkillVersionRow>();
  return row ? toVersion(row) : null;
}

/** Makes an earlier version current; what it replaces becomes a version, so it can be undone. */
export async function restoreSkillVersion(
  db: D1Database,
  uid: string,
  now: number,
  id: string,
  versionId: string,
): Promise<Skill | null> {
  const version = await getSkillVersion(db, uid, id, versionId);
  if (!version) return null;
  return updateSkill(db, uid, now, id, version);
}

export async function deleteSkill(db: D1Database, uid: string, id: string): Promise<boolean> {
  const [, deleted] = await db.batch([
    db.prepare('DELETE FROM skill_shares WHERE skill_id = ? AND owner_uid = ?').bind(id, uid),
    db.prepare('DELETE FROM skills WHERE id = ? AND owner_uid = ?').bind(id, uid),
    db.prepare('DELETE FROM skill_versions WHERE skill_id = ? AND owner_uid = ?').bind(id, uid),
  ]);
  return (deleted?.meta.changes ?? 0) > 0;
}

/**
 * A private copy of a skill the caller can see, owned by the caller. If they already have a skill
 * with its name, the copy gets the first free one of name-2, name-3…
 */
export async function copySkill(
  db: D1Database,
  uid: string,
  now: number,
  id: string,
): Promise<Skill | null> {
  const source = await getSkill(db, uid, id);
  if (!source) return null;
  let name = source.name;
  for (let n = 2; (await nameTaken(db, uid, name)) && n < 100; n++) {
    const suffix = `-${String(n)}`;
    name = `${source.name.slice(0, SKILL_LIMITS.name - suffix.length).replace(/-+$/, '')}${suffix}`;
  }
  return saveSkill(db, uid, now, { ...source, name }, source.id);
}

/** Makes a skill public to signed-in users or to the web (§4.5). Website only, after a preview. */
export async function publishSkill(
  db: D1Database,
  uid: string,
  now: number,
  id: string,
  audience: Audience,
): Promise<Skill | null> {
  const skill = await getSkill(db, uid, id);
  if (!skill?.mine) return null;
  await checkCanPublish(db, uid, now, skill.author);
  if (skill.status !== 'active') {
    throw new PublishError('This skill was restricted by moderation and can’t be made public.');
  }
  if (skill.visibility === audience) return skill;
  await db
    .prepare(
      `UPDATE skills SET visibility = 'public', audience = ?,
         published_at = CASE WHEN visibility = 'public' THEN published_at ELSE ? END, updated_at = ?
       WHERE id = ? AND owner_uid = ? AND status = 'active'`,
    )
    .bind(audience, now, now, id, uid)
    .run();
  return getSkill(db, uid, id);
}

/** Makes one of the caller's public skills private again. */
export async function unpublishSkill(
  db: D1Database,
  uid: string,
  now: number,
  id: string,
): Promise<boolean> {
  const { meta } = await db
    .prepare(
      `UPDATE skills SET visibility = 'private', audience = 'users', published_at = NULL, updated_at = ?
       WHERE id = ? AND owner_uid = ?`,
    )
    .bind(now, id, uid)
    .run();
  return meta.changes > 0;
}
