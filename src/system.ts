import {
  RUN_KEYS,
  SEARCH,
  embed,
  errorText,
  lastSearchStatus,
  type IndexRun,
  type SearchDeps,
  type SearchKind,
  type SearchStatus,
} from './search';

/**
 * The admin's System page (docs/DESIGN.md §8c): what runs behind the site and whether it works.
 * The deployed version, the scheduled jobs, the search index and its queue, and the database.
 * Numbers, IDs and error messages only; the titles of private items are never shown here.
 */

/** Settings keys the scheduled jobs write when they run, so a stopped schedule shows. */
export const HEARTBEAT = { minute: 'cron_minute_at', daily: 'cron_daily_at' } as const;

export async function beat(db: D1Database, key: string, at: number): Promise<void> {
  try {
    await db
      .prepare(
        `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      )
      .bind(key, String(at), at)
      .run();
  } catch {
    // A missed beat must not stop the job.
  }
}

export interface Deployment {
  id: string | null;
  tag: string | null;
  /** ISO time the version was uploaded. */
  timestamp: string | null;
}

export function deployment(env: Env): Deployment {
  const meta = (env as { CF_VERSION_METADATA?: WorkerVersionMetadata }).CF_VERSION_METADATA;
  return {
    id: meta?.id ?? null,
    tag: meta?.tag || null,
    timestamp: meta?.timestamp ?? null,
  };
}

export interface IndexInfo {
  ok: boolean;
  vectors: number | null;
  dimensions: number | null;
  /** When the index last applied a write (Vectorize applies them asynchronously). */
  processedAt: string | null;
  mutation: string | null;
  ms: number;
  error: string | null;
}

/** Asks the index how it is, live. */
export async function indexInfo(deps: SearchDeps | null): Promise<IndexInfo | null> {
  if (!deps) return null;
  const started = Date.now();
  try {
    const info = await deps.index.describe();
    const processed = info.processedUpToDatetime as unknown;
    return {
      ok: true,
      vectors: info.vectorCount,
      dimensions: info.dimensions,
      processedAt:
        typeof processed === 'number'
          ? new Date(processed).toISOString()
          : typeof processed === 'string'
            ? processed
            : null,
      mutation: info.processedUpToMutation ? String(info.processedUpToMutation) : null,
      ms: Date.now() - started,
      error: null,
    };
  } catch (error) {
    return {
      ok: false,
      vectors: null,
      dimensions: null,
      processedAt: null,
      mutation: null,
      ms: Date.now() - started,
      error: errorText(error),
    };
  }
}

export interface QueueStats {
  waiting: number;
  /** Waiting and due now: the next run takes them. */
  due: number;
  /** Failed at least once and waiting to be tried again. */
  failing: number;
  maxAttempts: number;
  oldestQueuedAt: number | null;
  nextRetryAt: number | null;
  /** The most frequent error among the waiting items. */
  topError: string | null;
}

export async function queueStats(db: D1Database, now: number): Promise<QueueStats> {
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS waiting, COALESCE(SUM(next_at <= ?1), 0) AS due,
         COALESCE(SUM(attempts > 0), 0) AS failing, COALESCE(MAX(attempts), 0) AS max_attempts,
         MIN(queued_at) AS oldest, MIN(CASE WHEN next_at > ?1 THEN next_at END) AS next_retry,
         (SELECT last_error FROM search_queue WHERE last_error IS NOT NULL
          GROUP BY last_error ORDER BY COUNT(*) DESC LIMIT 1) AS top_error
       FROM search_queue`,
    )
    .bind(now)
    .first<{
      waiting: number;
      due: number;
      failing: number;
      max_attempts: number;
      oldest: number | null;
      next_retry: number | null;
      top_error: string | null;
    }>();
  return {
    waiting: row?.waiting ?? 0,
    due: row?.due ?? 0,
    failing: row?.failing ?? 0,
    maxAttempts: row?.max_attempts ?? 0,
    oldestQueuedAt: row?.oldest ?? null,
    nextRetryAt: row?.next_retry ?? null,
    topError: row?.top_error ?? null,
  };
}

export interface QueuedItem {
  kind: SearchKind;
  id: string;
  queuedAt: number;
  attempts: number;
  nextAt: number;
  error: string | null;
  /** Whether the item still exists (a deleted one waits to lose its vector). */
  exists: boolean;
  /** Its title or name, only if it is public. */
  title: string | null;
}

/** The waiting items, those that failed first, then the oldest. */
export async function queuedItems(db: D1Database, limit = 100): Promise<QueuedItem[]> {
  const { results } = await db
    .prepare(
      `SELECT q.kind, q.item_id, q.queued_at, q.attempts, q.next_at, q.last_error,
         COALESCE(p.id, k.id) IS NOT NULL AS present,
         CASE WHEN q.kind = 'prompt' AND p.visibility = 'public' THEN p.title
              WHEN q.kind = 'skill' AND k.visibility = 'public' THEN k.name END AS title
       FROM search_queue q
       LEFT JOIN prompts p ON q.kind = 'prompt' AND p.id = q.item_id
       LEFT JOIN skills k ON q.kind = 'skill' AND k.id = q.item_id
       ORDER BY q.attempts DESC, q.queued_at LIMIT ?`,
    )
    .bind(limit)
    .all<{
      kind: SearchKind;
      item_id: string;
      queued_at: number;
      attempts: number;
      next_at: number;
      last_error: string | null;
      present: number;
      title: string | null;
    }>();
  return results.map((r) => ({
    kind: r.kind,
    id: r.item_id,
    queuedAt: r.queued_at,
    attempts: r.attempts,
    nextAt: r.next_at,
    error: r.last_error,
    exists: r.present === 1,
    title: r.title,
  }));
}

/** Failed items are tried at the next run instead of waiting for their time. */
export async function retryNow(db: D1Database): Promise<number> {
  const result = await db.prepare('UPDATE search_queue SET next_at = 0 WHERE next_at > 0').run();
  return result.meta.changes;
}

/** Every prompt and skill is queued again, to rebuild every vector (after a model change). */
export async function requeueAll(db: D1Database, now: number): Promise<number> {
  const [prompts, skills] = await db.batch([
    db
      .prepare(
        `INSERT INTO search_queue (kind, item_id, queued_at) SELECT 'prompt', id, ? FROM prompts
         WHERE true ON CONFLICT (kind, item_id)
         DO UPDATE SET queued_at = excluded.queued_at, next_at = 0, attempts = 0`,
      )
      .bind(now),
    db
      .prepare(
        `INSERT INTO search_queue (kind, item_id, queued_at) SELECT 'skill', id, ? FROM skills
         WHERE true ON CONFLICT (kind, item_id)
         DO UPDATE SET queued_at = excluded.queued_at, next_at = 0, attempts = 0`,
      )
      .bind(now),
  ]);
  return (prompts?.meta.changes ?? 0) + (skills?.meta.changes ?? 0);
}

// ---- Trying a search ------------------------------------------------------------------------------

export interface ProbeMatch {
  kind: SearchKind;
  id: string;
  score: number;
  /** Above SEARCH.minScore: it would be shown. */
  kept: boolean;
  public: boolean;
  /** Only for public items. */
  title: string | null;
}

export interface Probe {
  ok: boolean;
  embedMs: number;
  queryMs: number;
  matches: ProbeMatch[];
  error: string | null;
}

/**
 * What the index answers for a query, with each match's similarity: for tuning the cut. All items,
 * as an admin; titles only of public ones. Nothing is noted or logged about the query.
 */
export async function probe(db: D1Database, deps: SearchDeps, query: string): Promise<Probe> {
  let embedMs = 0;
  let queryMs = 0;
  try {
    const started = Date.now();
    const [vector] = await embed(deps, [query.slice(0, SEARCH.textChars)]);
    embedMs = Date.now() - started;
    if (!vector) throw new Error('No vector for the query');
    const asked = Date.now();
    const answers = await Promise.all(
      (['prompt', 'skill'] as const).map(async (kind) => ({
        kind,
        answer: await deps.index.query(vector, {
          topK: 20,
          filter: { kind },
          returnMetadata: 'none',
        }),
      })),
    );
    queryMs = Date.now() - asked;
    // Each answer only with its own kind's vectors, whatever the index sent.
    for (const a of answers) {
      a.answer.matches = a.answer.matches.filter((m) => m.id.startsWith(`${a.kind}:`));
    }
    const ids = (kind: SearchKind) =>
      answers
        .filter((a) => a.kind === kind)
        .flatMap((a) => a.answer.matches.map((m) => m.id.slice(kind.length + 1)));
    const [prompts, skills] = await db.batch([
      db
        .prepare(
          `SELECT id, title, visibility = 'public' AND status = 'active' AS public FROM prompts
           WHERE id IN (SELECT value FROM json_each(?))`,
        )
        .bind(JSON.stringify(ids('prompt'))),
      db
        .prepare(
          `SELECT id, name AS title, visibility = 'public' AND status = 'active' AS public FROM skills
           WHERE id IN (SELECT value FROM json_each(?))`,
        )
        .bind(JSON.stringify(ids('skill'))),
    ]);
    const known = new Map<string, { title: string; public: number }>();
    for (const [kind, result] of [
      ['prompt', prompts],
      ['skill', skills],
    ] as const) {
      for (const row of (result?.results ?? []) as {
        id: string;
        title: string;
        public: number;
      }[]) {
        known.set(`${kind}:${row.id}`, row);
      }
    }
    const matches = answers
      .flatMap(({ kind, answer }) =>
        answer.matches.map((m) => {
          const item = known.get(m.id);
          return {
            kind,
            id: m.id.slice(kind.length + 1),
            score: Math.round(m.score * 1000) / 1000,
            kept: m.score >= SEARCH.minScore,
            public: item?.public === 1,
            title: item?.public === 1 ? item.title : null,
          };
        }),
      )
      .sort((a, b) => b.score - a.score);
    return { ok: true, embedMs, queryMs, matches, error: null };
  } catch (error) {
    return { ok: false, embedMs, queryMs, matches: [], error: errorText(error) };
  }
}

// ---- Everything for the page ----------------------------------------------------------------------

/** Rows per table, for a sense of size. */
const TABLES = [
  'prompts',
  'skills',
  'prompt_versions',
  'skill_versions',
  'shared_sessions',
  'session_entries',
  'profiles',
  'feedback_posts',
  'feedback_votes',
  'evaluations',
  'messages',
  'search_queue',
  'audit_events',
] as const;

export interface SystemReport {
  now: number;
  deployment: Deployment;
  bindings: { ai: boolean; index: boolean; claudeKey: boolean; mail: boolean };
  heartbeats: { minute: number | null; daily: number | null };
  search: {
    index: IndexInfo | null;
    queue: QueueStats;
    lastOk: IndexRun | null;
    lastFailed: IndexRun | null;
    lastSearch: SearchStatus | null;
    items: { prompts: number; skills: number };
    config: typeof SEARCH;
  };
  database: { rows: Record<string, number>; bytes: number | null };
}

export async function systemReport(
  env: Env,
  deps: SearchDeps | null,
  now: number,
): Promise<SystemReport> {
  const db = env.DB;
  const counts = db.prepare(
    `SELECT ${TABLES.map((t) => `(SELECT COUNT(*) FROM ${t}) AS ${t}`).join(', ')}`,
  );
  const settings = db.prepare('SELECT key, value FROM settings WHERE key IN (?, ?, ?, ?)');
  const [index, queue, lastSearch, countResult, settingRows] = await Promise.all([
    indexInfo(deps),
    queueStats(db, now),
    lastSearchStatus(db),
    counts.all<Record<string, number>>(),
    settings
      .bind(HEARTBEAT.minute, HEARTBEAT.daily, RUN_KEYS.ok, RUN_KEYS.failed)
      .all<{ key: string; value: string }>(),
  ]);
  const value = (key: string) => settingRows.results.find((r) => r.key === key)?.value ?? null;
  const run = (key: string): IndexRun | null => {
    const v = value(key);
    if (!v) return null;
    try {
      return JSON.parse(v) as IndexRun;
    } catch {
      return null;
    }
  };
  const number = (key: string) => {
    const v = Number(value(key));
    return Number.isFinite(v) && v > 0 ? v : null;
  };
  const rows = countResult.results[0] ?? {};
  const secrets = env as { ANTHROPIC_API_KEY?: string; CONTACT_TO?: string };
  return {
    now,
    deployment: deployment(env),
    bindings: {
      ai: deps !== null,
      index: deps !== null,
      claudeKey: !!secrets.ANTHROPIC_API_KEY,
      mail: !!secrets.CONTACT_TO,
    },
    heartbeats: { minute: number(HEARTBEAT.minute), daily: number(HEARTBEAT.daily) },
    search: {
      index,
      queue,
      lastOk: run(RUN_KEYS.ok),
      lastFailed: run(RUN_KEYS.failed),
      lastSearch,
      items: { prompts: rows.prompts ?? 0, skills: rows.skills ?? 0 },
      config: SEARCH,
    },
    database: {
      rows: Object.fromEntries(TABLES.map((t) => [t, rows[t] ?? 0])),
      bytes: countResult.meta.size_after,
    },
  };
}

/** The one-word state of search by meaning, for the overview and the System page. */
export function searchHealth(report: Pick<SystemReport, 'search' | 'bindings' | 'now'>): {
  state: 'ok' | 'working' | 'trouble' | 'off';
  text: string;
} {
  const { search, bindings, now } = report;
  if (!bindings.ai || !bindings.index)
    return { state: 'off', text: 'Workers AI or the index isn’t bound' };
  if (search.index && !search.index.ok)
    return { state: 'trouble', text: 'The index doesn’t answer' };
  const failedLast =
    search.lastFailed && (!search.lastOk || search.lastFailed.at > search.lastOk.at);
  if (failedLast) return { state: 'trouble', text: 'The last indexing run failed' };
  if (search.lastSearch && !search.lastSearch.ok)
    return { state: 'trouble', text: 'The last search fell back to words' };
  if (search.queue.waiting > 0) {
    const stuck =
      search.queue.oldestQueuedAt !== null && now - search.queue.oldestQueuedAt > 15 * 60;
    return stuck
      ? { state: 'trouble', text: 'Items have waited more than 15 minutes' }
      : { state: 'working', text: 'Indexing what changed' };
  }
  return { state: 'ok', text: 'Up to date' };
}
