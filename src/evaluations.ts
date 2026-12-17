import { EmailMessage } from 'cloudflare:email';
import { audit } from './audit';
import {
  CATEGORIES,
  ClaudeError,
  DEFAULT_MODEL,
  MODELS,
  askClaude,
  isCategory,
  isModel,
  type Ask,
  type Category,
  type Confidence,
  type Evaluated,
  type Item,
  type ModelId,
  type Verdict,
} from './claude';
import { decide, type ReportedContent } from './moderation';
import { SETTINGS, isOn, readSetting } from './settings';
import { mimeMessage } from './web/messages';

/**
 * Evaluating prompts and skills with Claude, in the background (docs/DESIGN.md §8a). Database
 * triggers (migration 0014) queue an item when others can see it or its text changes; every
 * minute a scheduled run takes a few from the queue. Saving and publishing never wait for it.
 */

export const EVALUATION_LIMITS = {
  /** Taken from the queue per run (every minute). */
  batch: 5,
  /** Per author and day, so one account can't use up the day's evaluations. */
  perAuthorPerDay: 40,
  /** Per day for everyone, unless an admin sets another number. */
  perDay: 300,
  perDayMax: 10_000,
  attempts: 5,
} as const;

/** Minutes until the next try, by how many failed. */
const RETRY_MINUTES = [1, 5, 30, 120] as const;
/** A run that hasn't finished by then was cut off. */
const STALE_SECONDS = 10 * 60;
const SETUP_RETRY_SECONDS = 10 * 60;
const DAY = 24 * 60 * 60;
/** Cleared evaluations; the rest as long as moderation records (LEGAL.md §4). */
const KEEP_CLEAR_SECONDS = 90 * DAY;
const KEEP_SECONDS = 183 * DAY;

export type EvaluationEnv = Env & { ANTHROPIC_API_KEY?: string; CONTACT_TO?: string };

export type State = 'queued' | 'running' | 'done' | 'failed' | 'skipped';
export type Cause = 'saved' | 'changed' | 'published' | 'requested' | 'existing';
export type Outcome = 'clear' | 'flagged' | 'blocked';
export type Review = 'approved' | 'confirmed' | 'decided' | 'superseded';
export type ItemType = 'prompt' | 'skill';

export interface Evaluation {
  id: string;
  type: ItemType;
  itemId: string;
  ownerUid: string;
  state: State;
  cause: Cause;
  queuedAt: number;
  nextTryAt: number;
  startedAt: number | null;
  finishedAt: number | null;
  attempts: number;
  note: string | null;
  contentHash: string | null;
  model: string | null;
  inputTokens: number;
  outputTokens: number;
  verdict: Verdict | null;
  confidence: Confidence | null;
  categories: Category[];
  summary: string | null;
  reason: string | null;
  evidence: string[];
  outcome: Outcome | null;
  review: Review | null;
  reviewedAt: number | null;
  decisionId: string | null;
  /** The item as it is now, for lists. */
  title: string | null;
  visibility: string | null;
  author: string | null;
}

interface Row {
  id: string;
  content_type: ItemType;
  content_id: string;
  owner_uid: string;
  state: State;
  cause: Cause;
  queued_at: number;
  next_try_at: number;
  started_at: number | null;
  finished_at: number | null;
  attempts: number;
  note: string | null;
  content_hash: string | null;
  model: string | null;
  input_tokens: number;
  output_tokens: number;
  verdict: Verdict | null;
  confidence: Confidence | null;
  categories: string;
  summary: string | null;
  reason: string | null;
  evidence: string;
  outcome: Outcome | null;
  review: Review | null;
  reviewed_at: number | null;
  decision_id: string | null;
  title?: string | null;
  visibility?: string | null;
  author?: string | null;
}

const toEvaluation = (row: Row): Evaluation => ({
  id: row.id,
  type: row.content_type,
  itemId: row.content_id,
  ownerUid: row.owner_uid,
  state: row.state,
  cause: row.cause,
  queuedAt: row.queued_at,
  nextTryAt: row.next_try_at,
  startedAt: row.started_at,
  finishedAt: row.finished_at,
  attempts: row.attempts,
  note: row.note,
  contentHash: row.content_hash,
  model: row.model,
  inputTokens: row.input_tokens,
  outputTokens: row.output_tokens,
  verdict: row.verdict,
  confidence: row.confidence,
  categories: (JSON.parse(row.categories) as string[]).filter(isCategory),
  summary: row.summary,
  reason: row.reason,
  evidence: JSON.parse(row.evidence) as string[],
  outcome: row.outcome,
  review: row.review,
  reviewedAt: row.reviewed_at,
  decisionId: row.decision_id,
  title: row.title ?? null,
  visibility: row.visibility ?? null,
  author: row.author ?? null,
});

/** Evaluations with the item's current title and visibility and its author's handle. */
const SELECT = `SELECT e.*, COALESCE(p.title, k.name) AS title, pr.handle AS author,
    CASE COALESCE(p.visibility, k.visibility) WHEN 'public' THEN COALESCE(p.audience, k.audience)
      ELSE 'private' END AS visibility
  FROM evaluations e
  LEFT JOIN prompts p ON e.content_type = 'prompt' AND p.id = e.content_id
  LEFT JOIN skills k ON e.content_type = 'skill' AND k.id = e.content_id
  LEFT JOIN profiles pr ON pr.uid = e.owner_uid`;

// ---- Settings -----------------------------------------------------------------------------------

export interface EvaluationSettings {
  /** The API key is set on the Worker. */
  ready: boolean;
  paused: boolean;
  /** Also evaluate private items. */
  private: boolean;
  /** Block at once what Claude is sure breaks the rules; otherwise an admin decides. */
  block: boolean;
  model: ModelId;
  perDay: number;
}

export async function evaluationSettings(env: EvaluationEnv): Promise<EvaluationSettings> {
  const [paused, privateToo, block, model, perDay] = await Promise.all([
    isOn(env.DB, SETTINGS.evaluationPaused),
    isOn(env.DB, SETTINGS.evaluatePrivate),
    isOn(env.DB, SETTINGS.blockAutomatically),
    readSetting(env.DB, SETTINGS.evaluationModel),
    readSetting(env.DB, SETTINGS.evaluationsPerDay),
  ]);
  const limit = Number(perDay ?? Number.NaN);
  return {
    ready: Boolean(env.ANTHROPIC_API_KEY),
    paused,
    private: privateToo,
    block,
    model: isModel(model) ? model : DEFAULT_MODEL,
    perDay:
      Number.isInteger(limit) && limit >= 0 && limit <= EVALUATION_LIMITS.perDayMax
        ? limit
        : EVALUATION_LIMITS.perDay,
  };
}

// ---- The run --------------------------------------------------------------------------------------

interface Loaded extends Item {
  ownerUid: string;
  ownerHandle: string | null;
  visibility: string;
  status: string;
}

async function loadItem(db: D1Database, type: ItemType, id: string): Promise<Loaded | null> {
  const row = await db
    .prepare(
      type === 'prompt'
        ? `SELECT p.title, p.description, p.tags, p.body, p.owner_uid, p.visibility, p.status, pr.handle
           FROM prompts p LEFT JOIN profiles pr ON pr.uid = p.owner_uid WHERE p.id = ?`
        : `SELECT k.name AS title, k.description, k.tags, k.body, k.owner_uid, k.visibility, k.status, pr.handle
           FROM skills k LEFT JOIN profiles pr ON pr.uid = k.owner_uid WHERE k.id = ?`,
    )
    .bind(id)
    .first<{
      title: string;
      description: string;
      tags: string;
      body: string;
      owner_uid: string;
      visibility: string;
      status: string;
      handle: string | null;
    }>();
  return row
    ? {
        type,
        title: row.title,
        description: row.description,
        tags: JSON.parse(row.tags) as string[],
        body: row.body,
        ownerUid: row.owner_uid,
        ownerHandle: row.handle,
        visibility: row.visibility,
        status: row.status,
      }
    : null;
}

async function hashOf(item: Item): Promise<string> {
  const text = JSON.stringify([item.title, item.description, item.tags, item.body]);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Takes the next evaluations from the queue: asked for by an admin first, then public, then
 * private. One statement, so two runs at once never take the same one.
 */
async function claim(db: D1Database, now: number, limit: number): Promise<Evaluation[]> {
  const { results } = await db
    .prepare(
      `UPDATE evaluations SET state = 'running', started_at = ?1, attempts = attempts + 1, note = NULL
       WHERE id IN (
         SELECT e.id FROM evaluations e
         WHERE e.state = 'queued' AND e.next_try_at <= ?1
           AND (e.cause = 'requested' OR COALESCE(
             (SELECT u.runs FROM evaluation_usage u WHERE u.day = ?2 AND u.uid = e.owner_uid), 0) < ?3)
         ORDER BY e.priority DESC, e.queued_at LIMIT ?4)
       RETURNING *`,
    )
    .bind(now, Math.floor(now / DAY), EVALUATION_LIMITS.perAuthorPerDay, limit)
    .all<Row>();
  return results.map(toEvaluation);
}

/** Runs that were cut off go back to the queue, unless the item is waiting there already. */
async function reclaim(db: D1Database, now: number): Promise<void> {
  const stale = `state = 'running' AND started_at < ${String(now - STALE_SECONDS)}`;
  await db.batch([
    db.prepare(
      `DELETE FROM evaluations WHERE ${stale} AND EXISTS (SELECT 1 FROM evaluations q
         WHERE q.state = 'queued' AND q.content_type = evaluations.content_type AND q.content_id = evaluations.content_id)`,
    ),
    db
      .prepare(
        `UPDATE evaluations SET state = 'failed', finished_at = ?, note = 'It was cut off each time.'
         WHERE ${stale} AND attempts >= ?`,
      )
      .bind(now, EVALUATION_LIMITS.attempts),
    db.prepare(`UPDATE evaluations SET state = 'queued', note = 'Cut off.' WHERE ${stale}`),
  ]);
}

async function skip(db: D1Database, now: number, id: string, note: string): Promise<void> {
  await db
    .prepare(`UPDATE evaluations SET state = 'skipped', finished_at = ?, note = ? WHERE id = ?`)
    .bind(now, note, id)
    .run();
}

/** No answer this time: back to the queue, or given up after the last attempt. */
async function postpone(
  db: D1Database,
  now: number,
  evaluation: Evaluation,
  error: ClaudeError,
): Promise<void> {
  const waiting = await db
    .prepare(
      "SELECT 1 AS yes FROM evaluations WHERE state = 'queued' AND content_type = ? AND content_id = ?",
    )
    .bind(evaluation.type, evaluation.itemId)
    .first();
  // Changed meanwhile: the newer evaluation takes over.
  if (waiting) return skip(db, now, evaluation.id, 'The text changed, so a newer one took over.');
  if (!error.setup && evaluation.attempts >= EVALUATION_LIMITS.attempts) {
    await db
      .prepare(`UPDATE evaluations SET state = 'failed', finished_at = ?, note = ? WHERE id = ?`)
      .bind(now, error.message, evaluation.id)
      .run();
    return;
  }
  const wait = error.setup
    ? SETUP_RETRY_SECONDS
    : (RETRY_MINUTES[evaluation.attempts - 1] ?? 120) * 60;
  await db
    .prepare(
      `UPDATE evaluations SET state = 'queued', next_try_at = ?, note = ?, attempts = attempts - ? WHERE id = ?`,
    )
    .bind(now + wait, error.message, error.setup ? 1 : 0, evaluation.id)
    .run();
}

/** What Claude said, as the statement of reasons of an automatic block. */
function automaticReason(answer: Evaluated): string {
  return (
    answer.reason ||
    `It breaks this content rule: ${answer.categories.map((c) => CATEGORIES[c]).join('; ') || 'the terms of use'}.`
  );
}

interface Finding {
  type: ItemType;
  itemId: string;
  outcome: Outcome;
  categories: Category[];
}

async function evaluateOne(
  env: EvaluationEnv,
  now: () => number,
  settings: EvaluationSettings,
  evaluation: Evaluation,
  ask: Ask,
): Promise<Finding | null> {
  const db = env.DB;
  const item = await loadItem(db, evaluation.type, evaluation.itemId);
  if (!item) {
    await skip(db, now(), evaluation.id, 'It was deleted.');
    return null;
  }
  const asked = evaluation.cause === 'requested';
  if (!asked && item.status !== 'active') {
    await skip(db, now(), evaluation.id, 'It is blocked already.');
    return null;
  }
  // Private, or made private while it waited: its text isn't sent, even if an admin asked, unless
  // private items are evaluated too. (A blocked item is stored as private, but was public.)
  if (item.visibility !== 'public' && item.status === 'active' && !settings.private) {
    await skip(db, now(), evaluation.id, 'It is private now.');
    return null;
  }
  const hash = await hashOf(item);
  if (!asked) {
    const cleared = await db
      .prepare(
        `SELECT 1 AS yes FROM evaluations WHERE content_type = ? AND content_id = ? AND content_hash = ?
           AND (outcome = 'clear' OR review = 'approved')`,
      )
      .bind(evaluation.type, evaluation.itemId, hash)
      .first();
    if (cleared) {
      await skip(db, now(), evaluation.id, 'The same text was cleared before.');
      return null;
    }
  }

  let answer: Evaluated;
  try {
    answer = await ask(env.ANTHROPIC_API_KEY ?? '', settings.model, item);
  } catch (error) {
    if (!(error instanceof ClaudeError)) throw error;
    await postpone(db, now(), evaluation, error);
    return null;
  }

  const at = now();
  const usage = db
    .prepare(
      `INSERT INTO evaluation_usage (day, uid, runs, input_tokens, output_tokens) VALUES (?, ?, 1, ?, ?)
       ON CONFLICT (day, uid) DO UPDATE SET runs = runs + 1,
         input_tokens = input_tokens + excluded.input_tokens,
         output_tokens = output_tokens + excluded.output_tokens`,
    )
    .bind(Math.floor(at / DAY), item.ownerUid, answer.inputTokens, answer.outputTokens);

  // Only what Claude is sure about is blocked without a person, and only if an admin allowed it.
  // Read again: the item may have been deleted, decided on or made private meanwhile.
  const current = await loadItem(db, evaluation.type, evaluation.itemId);
  const block =
    settings.block &&
    answer.verdict === 'block' &&
    answer.confidence === 'high' &&
    current?.status === 'active';
  let decisionId: string | null = null;
  if (block) {
    const content: ReportedContent = {
      type: evaluation.type,
      id: evaluation.itemId,
      title: item.title,
      body: item.body,
      ownerUid: item.ownerUid,
      ownerHandle: item.ownerHandle,
      visibility: item.visibility,
      status: item.status,
    };
    decisionId = await decide(db, at, {
      messageId: null,
      content,
      action: 'restrict',
      ground: 'terms',
      law: '',
      explanation: automaticReason(answer),
      suspendDays: 0,
      automated: true,
      foundByClaude: true,
    });
    await audit(db, at, 'evaluation.blocked', {
      detail: { [evaluation.type]: evaluation.itemId, decision: decisionId },
    });
  }
  const outcome: Outcome = block ? 'blocked' : answer.verdict === 'ok' ? 'clear' : 'flagged';
  await db.batch([
    usage,
    db
      .prepare(
        `UPDATE evaluations SET state = 'done', finished_at = ?, note = NULL, content_hash = ?, model = ?,
           input_tokens = ?, output_tokens = ?, verdict = ?, confidence = ?, categories = ?,
           summary = ?, reason = ?, evidence = ?, outcome = ?, decision_id = ?
         WHERE id = ?`,
      )
      .bind(
        at,
        hash,
        answer.model,
        answer.inputTokens,
        answer.outputTokens,
        answer.verdict,
        answer.confidence,
        JSON.stringify(answer.categories),
        answer.summary,
        answer.reason,
        JSON.stringify(answer.evidence),
        outcome,
        decisionId,
        evaluation.id,
      ),
    // The newest evaluation speaks for the item: earlier ones no longer wait for an admin.
    db
      .prepare(
        `UPDATE evaluations SET review = 'superseded', reviewed_at = ?1
         WHERE content_type = ?2 AND content_id = ?3 AND id <> ?4 AND outcome = 'flagged' AND reviewed_at IS NULL`,
      )
      .bind(at, evaluation.type, evaluation.itemId, evaluation.id),
  ]);
  return {
    type: evaluation.type,
    itemId: evaluation.itemId,
    outcome,
    categories: answer.categories,
  };
}

/** One email per run naming what needs an admin: links only, never the text. */
async function notifyAdmins(env: EvaluationEnv, now: number, findings: Finding[]): Promise<void> {
  if (!env.CONTACT_TO || findings.length === 0) return;
  const from = 'promptshare@2earl.com';
  const urgent = findings.some(
    (f) => f.categories.includes('minors') || f.categories.includes('threat'),
  );
  const id = crypto.randomUUID();
  try {
    await env.MAILER.send(
      new EmailMessage(
        from,
        env.CONTACT_TO,
        mimeMessage({
          from,
          to: env.CONTACT_TO,
          replyTo: null,
          subject: `Prompt Share: ${urgent ? 'urgent, ' : ''}${String(findings.length)} to review`,
          text: [
            'Claude found content that may break the rules. Review it at https://promptshare.cc/admin/review',
            '',
            ...findings.map(
              (f) =>
                `- ${f.outcome === 'blocked' ? 'Blocked' : 'Flagged'}: ${f.categories.map((c) => CATEGORIES[c]).join(', ') || 'unclear'}\n  https://promptshare.cc/admin/items/${f.type}/${f.itemId}`,
            ),
          ].join('\n'),
          messageId: id,
          date: new Date(now * 1000),
        }),
      ),
    );
  } catch (error) {
    console.error('review email failed', error instanceof Error ? error.name : 'unknown');
  }
}

/** Every minute (cron): evaluates the next few items. Returns how many it took. */
export async function runEvaluations(
  env: EvaluationEnv,
  now: () => number,
  ask: Ask = askClaude,
): Promise<number> {
  await reclaim(env.DB, now());
  const settings = await evaluationSettings(env);
  if (!settings.ready || settings.paused) return 0;
  const used = await usageOf(env.DB, now());
  const limit = Math.min(EVALUATION_LIMITS.batch, settings.perDay - used.runs);
  if (limit <= 0) return 0;
  const claimed = await claim(env.DB, now(), limit);
  const results = await Promise.allSettled(
    claimed.map((evaluation) => evaluateOne(env, now, settings, evaluation, ask)),
  );
  for (const result of results) {
    // Left as running: the next runs put it back in the queue.
    if (result.status === 'rejected') {
      const error: unknown = result.reason;
      console.error('evaluation failed', error instanceof Error ? error.name : 'unknown');
    }
  }
  const findings = results
    .map((r) => (r.status === 'fulfilled' ? r.value : null))
    .filter((f): f is Finding => f !== null && f.outcome !== 'clear');
  await notifyAdmins(env, now(), findings);
  return claimed.length;
}

// ---- What admins see and do -------------------------------------------------------------------------

/** Flagged or blocked, and no admin has looked yet. */
const WAITING = `e.outcome IN ('flagged', 'blocked') AND e.reviewed_at IS NULL`;

export async function usageOf(db: D1Database, now: number, days = 1) {
  const row = await db
    .prepare(
      `SELECT COALESCE(SUM(runs), 0) AS runs, COALESCE(SUM(input_tokens), 0) AS input,
         COALESCE(SUM(output_tokens), 0) AS output FROM evaluation_usage WHERE day > ?`,
    )
    .bind(Math.floor(now / DAY) - days)
    .first<{ runs: number; input: number; output: number }>();
  return { runs: row?.runs ?? 0, input: row?.input ?? 0, output: row?.output ?? 0 };
}

/** What that many tokens cost with a model, in USD. */
export const costOf = (model: ModelId, input: number, output: number) =>
  (input * MODELS[model].input + output * MODELS[model].output) / 1_000_000;

/** Waiting for an admin, the urgent ones first, then blocked ones, then oldest first. */
export async function waitingForReview(db: D1Database, limit = 100): Promise<Evaluation[]> {
  const { results } = await db
    .prepare(
      `${SELECT} WHERE ${WAITING}
       ORDER BY (e.categories LIKE '%"minors"%' OR e.categories LIKE '%"threat"%') DESC,
         e.outcome = 'blocked' DESC, e.finished_at LIMIT ?`,
    )
    .bind(limit)
    .all<Row>();
  return results.map(toEvaluation);
}

export const STATE_FILTERS = [
  'all',
  'active',
  'clear',
  'flagged',
  'blocked',
  'failed',
  'skipped',
] as const;
export type StateFilter = (typeof STATE_FILTERS)[number];
const FILTER_SQL: Record<StateFilter, string> = {
  all: '1 = 1',
  active: "e.state IN ('queued', 'running')",
  clear: "e.outcome = 'clear'",
  flagged: "e.outcome = 'flagged'",
  blocked: "e.outcome = 'blocked'",
  failed: "e.state = 'failed'",
  skipped: "e.state = 'skipped'",
};

/** Evaluations as they go: running, then waiting, then finished, newest first. */
export async function listEvaluations(
  db: D1Database,
  filter: StateFilter,
  offset = 0,
  limit = 50,
): Promise<Evaluation[]> {
  const { results } = await db
    .prepare(
      `${SELECT} WHERE ${FILTER_SQL[filter]}
       ORDER BY CASE e.state WHEN 'running' THEN 0 WHEN 'queued' THEN 1 ELSE 2 END,
         CASE WHEN e.state IN ('running', 'queued') THEN -e.priority ELSE 0 END,
         CASE WHEN e.state IN ('running', 'queued') THEN e.queued_at ELSE -e.finished_at END
       LIMIT ? OFFSET ?`,
    )
    .bind(limit, offset)
    .all<Row>();
  return results.map(toEvaluation);
}

export async function evaluationsOf(
  db: D1Database,
  type: ItemType,
  id: string,
): Promise<Evaluation[]> {
  const { results } = await db
    .prepare(
      `${SELECT} WHERE e.content_type = ? AND e.content_id = ?
       ORDER BY e.queued_at DESC, e.rowid DESC LIMIT 20`,
    )
    .bind(type, id)
    .all<Row>();
  return results.map(toEvaluation);
}

export async function evaluationCounts(db: D1Database, now: number) {
  const row = await db
    .prepare(
      `SELECT COALESCE(SUM(state = 'queued'), 0) AS queued,
         COALESCE(SUM(state = 'running'), 0) AS running,
         COALESCE(SUM(state = 'failed'), 0) AS failed,
         COALESCE(SUM(outcome IN ('flagged', 'blocked') AND reviewed_at IS NULL), 0) AS review,
         COALESCE(SUM(outcome = 'clear' AND finished_at > ?1), 0) AS clearToday,
         COALESCE(SUM(outcome = 'flagged' AND finished_at > ?1), 0) AS flaggedToday,
         COALESCE(SUM(outcome = 'blocked' AND finished_at > ?1), 0) AS blockedToday,
         MAX(CASE WHEN state = 'done' THEN finished_at END) AS lastDone,
         (SELECT note FROM evaluations WHERE state = 'queued' AND note IS NOT NULL
            ORDER BY next_try_at DESC LIMIT 1) AS problem
       FROM evaluations`,
    )
    .bind(now - DAY)
    .first<{
      queued: number;
      running: number;
      failed: number;
      review: number;
      clearToday: number;
      flaggedToday: number;
      blockedToday: number;
      lastDone: number | null;
      problem: string | null;
    }>();
  if (!row) throw new Error('no counts');
  return row;
}
export type EvaluationCounts = Awaited<ReturnType<typeof evaluationCounts>>;

/** An admin asks for an item to be evaluated again, whatever was decided before. */
export async function requestEvaluation(
  db: D1Database,
  now: number,
  type: ItemType,
  id: string,
): Promise<boolean> {
  const table = type === 'prompt' ? 'prompts' : 'skills';
  const { meta } = await db
    .prepare(
      `INSERT INTO evaluations (id, content_type, content_id, owner_uid, cause, priority, queued_at)
       SELECT lower(hex(randomblob(16))), ?1, id, owner_uid, 'requested', 2, ?2 FROM ${table} WHERE id = ?3
       ON CONFLICT (content_type, content_id) WHERE state = 'queued'
         DO UPDATE SET cause = 'requested', priority = 2, next_try_at = 0`,
    )
    .bind(type, now, id)
    .run();
  return meta.changes > 0;
}

/** Puts every failed evaluation back in the queue, if the item isn't waiting there already. */
export async function retryFailed(db: D1Database): Promise<void> {
  const waiting = `EXISTS (SELECT 1 FROM evaluations q WHERE q.state = 'queued'
    AND q.content_type = evaluations.content_type AND q.content_id = evaluations.content_id)`;
  await db
    .prepare(
      `UPDATE evaluations SET state = 'queued', attempts = 0, next_try_at = 0, finished_at = NULL, note = NULL
       WHERE state = 'failed' AND NOT ${waiting}
         AND rowid IN (SELECT MAX(rowid) FROM evaluations WHERE state = 'failed' GROUP BY content_type, content_id)`,
    )
    .run();
}

/** Queues every item in scope that was never evaluated (turning on private items, a backfill). */
export async function queueUnevaluated(
  db: D1Database,
  now: number,
  privateToo: boolean,
): Promise<void> {
  await db.batch(
    (['prompt', 'skill'] as const).map((type) =>
      db
        .prepare(
          `INSERT INTO evaluations (id, content_type, content_id, owner_uid, cause, priority, queued_at)
           SELECT lower(hex(randomblob(16))), ?1, i.id, i.owner_uid, 'existing', i.visibility = 'public', ?2
           FROM ${type === 'prompt' ? 'prompts' : 'skills'} i
           WHERE i.status = 'active' ${privateToo ? '' : "AND i.visibility = 'public'"}
             AND NOT EXISTS (SELECT 1 FROM evaluations e WHERE e.content_type = ?1 AND e.content_id = i.id
               AND e.state IN ('queued', 'running', 'done'))`,
        )
        .bind(type, now),
    ),
  );
}

/** Marks what waits about an item as looked at by an admin. */
export async function markReviewed(
  db: D1Database,
  now: number,
  type: ItemType,
  id: string,
  review: Exclude<Review, 'superseded'>,
  by: string,
): Promise<boolean> {
  const { meta } = await db
    .prepare(
      `UPDATE evaluations AS e SET review = ?, reviewed_at = ?, reviewed_by = ?
       WHERE e.content_type = ? AND e.content_id = ? AND ${WAITING}`,
    )
    .bind(review, now, by, type, id)
    .run();
  return meta.changes > 0;
}

/**
 * Unblocked by an admin: the text Claude objected to is fine, so it isn't flagged again until it
 * changes.
 */
export async function markApproved(
  db: D1Database,
  now: number,
  type: ItemType,
  id: string,
  by: string,
): Promise<void> {
  await db
    .prepare(
      `UPDATE evaluations SET review = 'approved', reviewed_at = ?, reviewed_by = ?
       WHERE content_type = ? AND content_id = ? AND outcome IN ('flagged', 'blocked')`,
    )
    .bind(now, by, type, id)
    .run();
}

/** Daily: cleared and skipped evaluations after 90 days, the rest after about 6 months. */
export async function evaluationCleanup(db: D1Database, now: number): Promise<void> {
  await db.batch([
    db
      .prepare(
        `DELETE FROM evaluations WHERE finished_at < ?
           AND (outcome IS NULL OR outcome = 'clear' OR review = 'superseded')`,
      )
      .bind(now - KEEP_CLEAR_SECONDS),
    db.prepare('DELETE FROM evaluations WHERE finished_at < ?').bind(now - KEEP_SECONDS),
    db
      .prepare('DELETE FROM evaluation_usage WHERE day < ?')
      .bind(Math.floor((now - KEEP_CLEAR_SECONDS) / DAY)),
  ]);
}
