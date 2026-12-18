import { secretHash } from './web/auth';

/**
 * Search by meaning (docs/DESIGN.md §4.6). Workers AI turns text into a vector; the Vectorize
 * index keeps one vector per prompt and skill, with no text in it. A search asks the index which
 * items mean something close to the words and asks the database (FTS) which contain them, and
 * merges both lists. The database then decides, as for every other read, what the caller may see:
 * the index only proposes.
 *
 * The index is kept current by the database: triggers (migration 0016) queue every change, and
 * the scheduled run each minute brings the queued items' vectors up to date. Without Workers AI
 * or the index (tests, an outage), search finds words as before.
 */

export const SEARCH = {
  /** Multilingual (English, Turkish and 100 more), 1024 dimensions, up to 8192 tokens. */
  model: '@cf/baai/bge-m3',
  dimensions: 1024,
  index: 'promptshare-search',
  /** Items brought up to date per scheduled run. */
  perRun: 20,
  /** Characters of an item turned into its vector: the start says what it is. */
  textChars: 4_000,
  /** Matches asked of the index per filter. */
  topK: 50,
  /**
   * Cosine similarity below which a match means something else (bge-m3). A first guess, tuned
   * from what /admin shows (`search_status`).
   */
  minScore: 0.4,
  /** Results merged from both lists at most; later pages find words only. */
  window: 150,
  /** Reciprocal rank fusion's constant: how much a top rank outweighs a lower one. */
  rrfK: 60,
  /** After the nth failure, wait this long before trying again (the last one repeats). */
  retryAfter: [60, 300, 1_800, 7_200, 86_400],
} as const;

export type SearchKind = 'prompt' | 'skill';

/** The bindings search by meaning needs, as an interface so tests can give stand-ins. */
export interface SearchDeps {
  ai: {
    run(model: string, input: { text: string[]; truncate_inputs?: boolean }): Promise<unknown>;
  };
  // `Vectorize` is the type of today's indexes; `wrangler types` still names the binding with the
  // beta's `VectorizeIndex`, whose describe() answers differently.
  index: Pick<Vectorize, 'query' | 'upsert' | 'deleteByIds' | 'describe'>;
  /** Keys the owner's ID in the index, so the index never holds a 2earl user ID. */
  ownerKey: string;
}

/** The deployed bindings, or null where they don't exist. */
export function searchDeps(env: Env): SearchDeps | null {
  if (!(env.AI as Ai | undefined) || !(env.SEARCH_INDEX as VectorizeIndex | undefined)) return null;
  return {
    ai: env.AI as unknown as SearchDeps['ai'],
    index: env.SEARCH_INDEX as unknown as Vectorize,
    ownerKey: env.SESSION_PEPPER,
  };
}

/** One vector per item: `prompt:<id>` or `skill:<id>` (at most 64 bytes, as Vectorize allows). */
export const vectorId = (kind: SearchKind, id: string) => `${kind}:${id}`;

/** What the index keeps instead of the owner's ID. */
export const ownerTag = (key: string, uid: string) => secretHash(key, 'search-owner', uid);

/** The texts' vectors, in order. */
export async function embed(deps: SearchDeps, texts: string[]): Promise<number[][]> {
  const result = (await deps.ai.run(SEARCH.model, { text: texts, truncate_inputs: true })) as {
    data?: number[][];
  };
  const data = result.data;
  if (!Array.isArray(data) || data.length !== texts.length) {
    throw new Error('Workers AI returned no vectors');
  }
  for (const vector of data) {
    if (!Array.isArray(vector) || vector.length !== SEARCH.dimensions) {
      throw new Error('Workers AI returned a vector of the wrong size');
    }
  }
  return data;
}

// ---- Keeping the index current ------------------------------------------------------------------

interface ItemRow {
  id: string;
  owner_uid: string;
  title: string;
  description: string;
  body: string;
  tags: string;
  visibility: string;
  audience: string;
  status: string;
}

/** The text an item's vector is made of: what it is called and says, then its start. */
export function documentText(row: Pick<ItemRow, 'title' | 'description' | 'body' | 'tags'>) {
  let tags: string[] = [];
  try {
    const parsed: unknown = JSON.parse(row.tags);
    if (Array.isArray(parsed)) tags = parsed.filter((t): t is string => typeof t === 'string');
  } catch {
    // Not JSON: no tags.
  }
  return [row.title, row.description, tags.join(', '), row.body]
    .filter((part) => part.trim())
    .join('\n\n')
    .slice(0, SEARCH.textChars);
}

const ITEM_SQL: Record<SearchKind, string> = {
  prompt: `SELECT id, owner_uid, title, description, body, tags, visibility, audience, status
           FROM prompts WHERE id IN (SELECT value FROM json_each(?))`,
  skill: `SELECT id, owner_uid, name AS title, description, body, tags, visibility, audience, status
          FROM skills WHERE id IN (SELECT value FROM json_each(?))`,
};

interface QueueRow {
  kind: SearchKind;
  item_id: string;
  queued_at: number;
  attempts: number;
}

/**
 * Brings up to SEARCH.perRun queued items' vectors up to date: an item that exists gets its vector
 * (again), one that is gone loses it. Returns how many were done. A failure leaves them queued, to
 * be tried again later; nothing is ever dropped.
 */
export async function indexQueued(db: D1Database, deps: SearchDeps, now: number): Promise<number> {
  const { results: queued } = await db
    .prepare(
      `SELECT kind, item_id, queued_at, attempts FROM search_queue WHERE next_at <= ?
       ORDER BY queued_at LIMIT ${String(SEARCH.perRun)}`,
    )
    .bind(now)
    .all<QueueRow>();
  if (queued.length === 0) return 0;
  const started = Date.now();
  let upserted = 0;
  let deleted = 0;
  try {
    const found = new Map<string, { kind: SearchKind; row: ItemRow }>();
    for (const kind of ['prompt', 'skill'] as const) {
      const ids = queued.filter((q) => q.kind === kind).map((q) => q.item_id);
      if (ids.length === 0) continue;
      const { results } = await db.prepare(ITEM_SQL[kind]).bind(JSON.stringify(ids)).all<ItemRow>();
      for (const row of results) found.set(vectorId(kind, row.id), { kind, row });
    }
    const present = [...found.entries()];
    const gone = queued.map((q) => vectorId(q.kind, q.item_id)).filter((vid) => !found.has(vid));
    if (present.length > 0) {
      const vectors = await embed(
        deps,
        present.map(([, { row }]) => documentText(row)),
      );
      const owners = new Map<string, string>();
      for (const [, { row }] of present) {
        if (!owners.has(row.owner_uid)) {
          owners.set(row.owner_uid, await ownerTag(deps.ownerKey, row.owner_uid));
        }
      }
      await deps.index.upsert(
        present.map(([vid, { kind, row }], i) => {
          const visible = row.visibility === 'public' && row.status === 'active';
          return {
            id: vid,
            values: vectors[i] ?? [],
            metadata: {
              kind,
              owner: owners.get(row.owner_uid) ?? '',
              public: visible,
              web: visible && row.audience === 'web',
            },
          };
        }),
      );
      upserted = present.length;
    }
    if (gone.length > 0) {
      await deps.index.deleteByIds(gone);
      deleted = gone.length;
    }
    // Only what is still as it was read: an item changed meanwhile stays queued.
    await db.batch(
      queued.map((q) =>
        db
          .prepare('DELETE FROM search_queue WHERE kind = ? AND item_id = ? AND queued_at = ?')
          .bind(q.kind, q.item_id, q.queued_at),
      ),
    );
    await noteRun(db, now, {
      ok: true,
      items: queued.length,
      upserted,
      deleted,
      ms: Date.now() - started,
    });
    return queued.length;
  } catch (error) {
    const message = errorText(error);
    await db.batch(
      queued.map((q) => {
        const wait = SEARCH.retryAfter[Math.min(q.attempts, SEARCH.retryAfter.length - 1)] ?? 60;
        return db
          .prepare(
            `UPDATE search_queue SET attempts = attempts + 1, next_at = ?, last_error = ?
             WHERE kind = ? AND item_id = ? AND queued_at = ?`,
          )
          .bind(now + wait, message, q.kind, q.item_id, q.queued_at);
      }),
    );
    await noteRun(db, now, {
      ok: false,
      items: queued.length,
      error: message,
      ms: Date.now() - started,
    });
    return 0;
  }
}

/** An error as one short line for the admin: its name and message, never content. */
export function errorText(error: unknown): string {
  return (error instanceof Error ? `${error.name}: ${error.message}` : String(error)).slice(0, 300);
}

/** Settings keys where the last indexing runs are noted (the System page, DESIGN §8c). */
export const RUN_KEYS = { ok: 'search_run_ok', failed: 'search_run_failed' } as const;

export type IndexRun =
  | { at: number; ok: true; items: number; upserted: number; deleted: number; ms: number }
  | { at: number; ok: false; items: number; error: string; ms: number };

type RunResult =
  | { ok: true; items: number; upserted: number; deleted: number; ms: number }
  | { ok: false; items: number; error: string; ms: number };

/** Keeps the last successful and the last failed run, one row each. Never throws. */
async function noteRun(db: D1Database, at: number, run: RunResult): Promise<void> {
  try {
    await db
      .prepare(
        `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      )
      .bind(run.ok ? RUN_KEYS.ok : RUN_KEYS.failed, JSON.stringify({ at, ...run }), at)
      .run();
  } catch {
    // The run itself is done.
  }
}

/** For /admin: how many wait, and how many of them failed at least once. */
export async function searchQueueCounts(
  db: D1Database,
): Promise<{ waiting: number; failing: number }> {
  const row = await db
    .prepare(
      'SELECT COUNT(*) AS waiting, COALESCE(SUM(attempts > 0), 0) AS failing FROM search_queue',
    )
    .first<{ waiting: number; failing: number }>();
  return { waiting: row?.waiting ?? 0, failing: row?.failing ?? 0 };
}

// ---- Searching ----------------------------------------------------------------------------------

/**
 * Which part of the index to ask: the caller's own items, public ones (signed-in users), public
 * on the web (anyone), or all (the database filters what the caller may see).
 */
export type Reach = 'mine' | 'public' | 'web' | 'all';

/** The reaches a search scope needs. */
export function reachesFor(scope: 'mine' | 'public' | 'shared' | 'all' | 'web'): Reach[] {
  switch (scope) {
    case 'mine':
      return ['mine'];
    case 'public':
      return ['public'];
    case 'web':
      return ['web'];
    case 'shared':
      return ['all'];
    case 'all':
      return ['mine', 'public', 'all'];
  }
}

/** What the index answered: IDs close enough, best first, and for /admin how close the best was. */
export interface MeaningResult {
  ids: string[];
  /** Matches before the SEARCH.minScore cut. */
  matches: number;
  /** The best cosine similarity, 0 without matches. */
  top: number;
}

/** Item IDs whose meaning is close to the query, best first. */
export async function meaningRanked(
  deps: SearchDeps,
  kind: SearchKind,
  query: string,
  reaches: Reach[],
  uid: string,
): Promise<MeaningResult> {
  const [vector] = await embed(deps, [query.slice(0, SEARCH.textChars)]);
  if (!vector) return { ids: [], matches: 0, top: 0 };
  const owner = reaches.includes('mine') && uid ? await ownerTag(deps.ownerKey, uid) : null;
  const filters: VectorizeVectorMetadataFilter[] = reaches.flatMap((reach) => {
    if (reach === 'mine') return owner ? [{ kind, owner }] : [];
    if (reach === 'public') return [{ kind, public: true }];
    if (reach === 'web') return [{ kind, web: true }];
    return [{ kind }];
  });
  const answers = await Promise.all(
    filters.map((filter) =>
      deps.index.query(vector, { topK: SEARCH.topK, filter, returnMetadata: 'none' }),
    ),
  );
  const best = new Map<string, number>();
  let matches = 0;
  let top = 0;
  for (const answer of answers) {
    for (const match of answer.matches) {
      matches++;
      top = Math.max(top, match.score);
      if (match.score < SEARCH.minScore) continue;
      const prefix = `${kind}:`;
      if (!match.id.startsWith(prefix)) continue;
      const id = match.id.slice(prefix.length);
      best.set(id, Math.max(best.get(id) ?? 0, match.score));
    }
  }
  return {
    ids: [...best.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id),
    matches,
    top,
  };
}

/** The settings key where the last search by meaning says how it went (shown on /admin). */
export const SEARCH_STATUS_KEY = 'search_status';

export type SearchStatus =
  | {
      at: number;
      ok: true;
      matches: number;
      top: number;
      vectors: number | null;
      processed: number | string | null;
    }
  | {
      at: number;
      ok: false;
      error: string;
      vectors: number | null;
      processed: number | string | null;
    };

/**
 * Notes how a search by meaning went: always after a failure, after a success at most hourly or
 * when the last one failed. Numbers and error messages only, never what was searched. Never
 * throws: a note must not break a search.
 */
export async function noteSearch(
  db: D1Database,
  deps: SearchDeps,
  result:
    { ok: true; matches: number; top: number; ids?: string[] } | { ok: false; error: unknown },
): Promise<void> {
  try {
    const at = Math.floor(Date.now() / 1000);
    const info = await deps.index.describe().catch(() => null);
    const vectors = info?.vectorCount ?? null;
    const processed = info?.processedUpToDatetime ?? null;
    const status: SearchStatus = result.ok
      ? {
          at,
          ok: true,
          matches: result.matches,
          top: Math.round(result.top * 1000) / 1000,
          vectors,
          processed,
        }
      : {
          at,
          ok: false,
          error: errorText(result.error),
          vectors,
          processed,
        };
    await db
      .prepare(
        `INSERT INTO settings (key, value, updated_at) VALUES (?1, ?2, ?3)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
         WHERE ?4 = 0 OR settings.updated_at < excluded.updated_at - 3600
           OR json_extract(settings.value, '$.ok') = 0`,
      )
      .bind(SEARCH_STATUS_KEY, JSON.stringify(status), at, result.ok ? 1 : 0)
      .run();
  } catch {
    // Nothing to do: the search itself went on.
  }
}

/** For /admin: how the last noted search by meaning went, or null before the first. */
export async function lastSearchStatus(db: D1Database): Promise<SearchStatus | null> {
  const row = await db
    .prepare('SELECT value FROM settings WHERE key = ?')
    .bind(SEARCH_STATUS_KEY)
    .first<{ value: string }>();
  if (!row) return null;
  try {
    return JSON.parse(row.value) as SearchStatus;
  } catch {
    return null;
  }
}

/** Reciprocal rank fusion: one list from several rankings, items ranked high in any first. */
export function fuse(rankings: string[][], cap: number = SEARCH.window): string[] {
  const scores = new Map<string, number>();
  for (const ranking of rankings) {
    ranking.forEach((id, rank) => {
      scores.set(id, (scores.get(id) ?? 0) + 1 / (SEARCH.rrfK + rank + 1));
    });
  }
  return [...scores.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, cap)
    .map(([id]) => id);
}

/**
 * One page of a search that finds both: `words` ranks items containing the words, `meaning` those
 * meaning something close, and `visible` returns those of the merged IDs the caller may see, with
 * the scope's filters applied. Throws if search by meaning fails, so the caller can fall back.
 */
export async function bothWays<T>(options: {
  offset: number;
  limit: number;
  words: () => Promise<string[]>;
  meaning: () => Promise<string[]>;
  visible: (ids: string[]) => Promise<Map<string, T>>;
}): Promise<{ items: T[]; more: boolean }> {
  const [words, meaning] = await Promise.all([options.words(), options.meaning()]);
  const merged = fuse([words, meaning]);
  const found = merged.length ? await options.visible(merged) : new Map<string, T>();
  const ordered = merged.flatMap((id) => {
    const item = found.get(id);
    return item === undefined ? [] : [item];
  });
  return {
    items: ordered.slice(options.offset, options.offset + options.limit),
    more: ordered.length > options.offset + options.limit,
  };
}

/** Whether a page can be searched both ways (inside the merged window, with words to look for). */
export const searchesBothWays = (
  deps: SearchDeps | null,
  query: string | undefined,
  offset: number,
  limit: number,
): deps is SearchDeps => !!deps && !!query?.trim() && offset + limit <= SEARCH.window;
