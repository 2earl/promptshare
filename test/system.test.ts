import { env, exports } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { savePrompt } from '../src/prompts';
import { RUN_KEYS, indexQueued, type SearchDeps } from '../src/search';
import {
  HEARTBEAT,
  beat,
  probe,
  queueStats,
  queuedItems,
  requeueAll,
  searchHealth,
  systemReport,
} from '../src/system';
import { count, publicPrompt, resetDatabase } from './helpers';

/** The admin's System page (docs/DESIGN.md §8c). */

const ORIGIN = 'https://promptshare.cc';
const ip = () => `198.51.100.${String(Math.floor(Math.random() * 250))}`;

function get(path: string, cookie = '') {
  return exports.default.fetch(
    new Request(`${ORIGIN}${path}`, {
      headers: { Cookie: cookie, 'CF-Connecting-IP': ip() },
      redirect: 'manual',
    }),
  );
}

function post(path: string, cookie: string) {
  return exports.default.fetch(
    new Request(`${ORIGIN}${path}`, {
      method: 'POST',
      headers: {
        Origin: ORIGIN,
        'Sec-Fetch-Site': 'same-origin',
        Cookie: cookie,
        'CF-Connecting-IP': ip(),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: '',
      redirect: 'manual',
    }),
  );
}

function cookieFrom(response: Response, name: string): string {
  for (const header of response.headers.getSetCookie()) {
    const [pair] = header.split(';');
    if (pair?.startsWith(`${name}=`)) return pair;
  }
  return '';
}

async function signIn(uid: string): Promise<string> {
  const start = await get('/signin');
  const authorize = new URL(start.headers.get('Location') ?? '');
  const code = `${uid}.${authorize.searchParams.get('code_challenge') ?? ''}`;
  const state = authorize.searchParams.get('state') ?? '';
  const done = await get(
    `/callback?code=${encodeURIComponent(code)}&state=${state}&iss=${encodeURIComponent('https://login.2earl.com')}`,
    cookieFrom(start, '__Host-signin'),
  );
  return cookieFrom(done, '__Host-session');
}

/** Stand-ins that work: a tiny index whose vectors all point the same way. */
function working(): SearchDeps {
  const store = new Map<string, number[]>();
  return {
    ownerKey: 'k',
    ai: {
      run: (_m, input) =>
        Promise.resolve({ data: input.text.map(() => new Array<number>(1024).fill(1 / 32)) }),
    },
    index: {
      upsert(vectors) {
        for (const v of vectors) store.set(v.id, Array.from(v.values));
        return Promise.resolve({ mutationId: 'm' });
      },
      deleteByIds(ids) {
        for (const id of ids) store.delete(id);
        return Promise.resolve({ mutationId: 'm' });
      },
      query() {
        return Promise.resolve({
          count: store.size,
          matches: [...store.keys()].map((id) => ({ id, score: 0.71 })),
        });
      },
      describe() {
        return Promise.resolve({
          vectorCount: store.size,
          dimensions: 1024,
          processedUpToDatetime: Date.parse('2026-12-18T00:10:30Z'),
          processedUpToMutation: 1,
        });
      },
    },
  };
}

beforeEach(async () => {
  await resetDatabase();
  await env.DB.batch(['signin_tx', 'web_sessions'].map((t) => env.DB.prepare(`DELETE FROM ${t}`)));
});

describe('the System page', () => {
  it('is for admins only', async () => {
    expect((await get('/admin/system', await signIn('user-1!aal2'))).status).toBe(404);
    expect((await post('/admin/system/search/reindex', await signIn('user-1!aal2'))).status).toBe(
      404,
    );
  });

  it('shows the index, the queue with errors, the Worker and the database', async () => {
    await savePrompt(env.DB, 'user-1', 10, { title: 'Secret title', body: 'b' });
    await publicPrompt('user-2', 'Open title', 'b');
    const admin = await signIn('admin-ann!aal2');
    // Workers AI exists only on Cloudflare: in tests the run fails, as in an outage.
    const run = await post('/admin/system/search/run', admin);
    expect(run.headers.get('Location')).toBe('/admin/system?ran=failed');
    expect(await count('search_queue', 'attempts = 1 AND last_error IS NOT NULL')).toBe(2);

    const html = await (await get('/admin/system?ran=failed', admin)).text();
    expect(html).toContain('The run failed');
    expect(html).toContain('Trouble');
    expect(html).toContain('Open title');
    expect(html).toContain('private prompt');
    expect(html).not.toContain('Secret title');
    expect(html).toContain('needs to be run remotely');
    expect(html).toContain('Last failed run');
    expect(html).toContain('<code>prompts</code>');
    expect(html).toContain('Every-minute job');
    expect(await count('audit_events', "event = 'admin.search_action'")).toBe(1);
  });

  it('retries failed items now and rebuilds every vector on request', async () => {
    await savePrompt(env.DB, 'user-1', 10, { title: 'A', body: 'b' });
    await env.DB.exec('UPDATE search_queue SET attempts = 2, next_at = 9999999999');
    const admin = await signIn('admin-ann!aal2');
    await post('/admin/system/search/retry', admin);
    expect(await count('search_queue', 'next_at = 0')).toBe(1);
    await env.DB.exec('DELETE FROM search_queue');
    expect((await post('/admin/system/search/reindex', admin)).headers.get('Location')).toBe(
      '/admin/system?done=requeued',
    );
    expect(await count('search_queue')).toBe(1);
  });

  it('tries a search with similarities, titles only of public items', async () => {
    const deps = working();
    await savePrompt(env.DB, 'user-1', 10, { title: 'Secret title', body: 'b' });
    await publicPrompt('user-2', 'Open title', 'b');
    await indexQueued(env.DB, deps, Math.floor(Date.now() / 1000) + 10);
    const result = await probe(env.DB, deps, 'anything');
    expect(result.ok).toBe(true);
    expect(result.matches).toHaveLength(2);
    expect(result.matches.map((m) => m.title).sort()).toEqual(['Open title', null]);
    expect(result.matches.every((m) => m.score === 0.71 && m.kept)).toBe(true);
  });
});

describe('what the page reads', () => {
  it('notes indexing runs, the index’s state and the scheduled jobs', async () => {
    const deps = working();
    await savePrompt(env.DB, 'user-1', 10, { title: 'A', body: 'b' });
    await indexQueued(env.DB, deps, Math.floor(Date.now() / 1000) + 10);
    await beat(env.DB, HEARTBEAT.minute, 1234);
    const report = await systemReport(env, deps, Math.floor(Date.now() / 1000));
    expect(report.search.lastOk).toMatchObject({ ok: true, items: 1, upserted: 1, deleted: 0 });
    expect(report.search.lastFailed).toBeNull();
    expect(report.search.index).toMatchObject({
      ok: true,
      vectors: 1,
      processedAt: '2026-12-18T00:10:30.000Z',
    });
    expect(report.heartbeats.minute).toBe(1234);
    expect(report.database.rows.prompts).toBe(1);
    expect(searchHealth(report)).toEqual({ state: 'ok', text: 'Up to date' });
    expect(await count('settings', 'key = ?', RUN_KEYS.ok)).toBe(1);
  });

  it('counts what waits and shows the oldest first among equals', async () => {
    const now = Math.floor(Date.now() / 1000);
    await savePrompt(env.DB, 'user-1', 10, { title: 'A', body: 'b' });
    await savePrompt(env.DB, 'user-1', 11, { title: 'B', body: 'b' });
    const one = await env.DB.prepare('SELECT item_id FROM search_queue LIMIT 1').first<{
      item_id: string;
    }>();
    await env.DB.prepare(
      "UPDATE search_queue SET attempts = 3, next_at = ?, last_error = 'Error: boom' WHERE item_id = ?",
    )
      .bind(now + 600, one?.item_id ?? '')
      .run();
    const stats = await queueStats(env.DB, now);
    expect(stats).toMatchObject({
      waiting: 2,
      due: 1,
      failing: 1,
      maxAttempts: 3,
      topError: 'Error: boom',
    });
    expect(stats.nextRetryAt).toBe(now + 600);
    const items = await queuedItems(env.DB);
    expect(items[0]).toMatchObject({
      attempts: 3,
      error: 'Error: boom',
      exists: true,
      title: null,
    });
    expect(await requeueAll(env.DB, now)).toBe(2);
    expect(await count('search_queue', 'attempts = 0 AND next_at = 0')).toBe(2);
  });
});
