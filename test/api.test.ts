import { env, exports } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { deleteUserData } from '../src/account';
import { ENDPOINTS } from '../src/api/routes';
import { createToken } from '../src/api/tokens';
import { collectMissing } from '../src/web/i18n';
import { connect, count, parsed, resetDatabase, tool } from './helpers';

/** The REST API (DESIGN §6b) and the MCP actions added with it. */

const ORIGIN = 'https://promptshare.cc';
const SAME_ORIGIN = { Origin: ORIGIN, 'Sec-Fetch-Site': 'same-origin' };
const ip = () => `198.51.100.${String(Math.floor(Math.random() * 250))}`;

beforeEach(async () => {
  await resetDatabase();
  await env.DB.batch(
    ['signin_tx', 'web_sessions', 'consents'].map((t) => env.DB.prepare(`DELETE FROM ${t}`)),
  );
});

function call(
  method: string,
  path: string,
  token = '',
  body?: unknown,
  headers: Record<string, string> = {},
) {
  return exports.default.fetch(
    new Request(`${ORIGIN}/api/v1${path}`, {
      method,
      headers: {
        'CF-Connecting-IP': ip(),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      redirect: 'manual',
    }),
  );
}

const json = async <T>(response: Response) => (await response.json()) as T;

const tokenFor = async (uid: string, scopes: string[], days = 30) =>
  (await createToken(env, uid, Math.floor(Date.now() / 1000), { name: 'test', scopes, days }))
    .token;

function page(path: string, cookie = '', headers: Record<string, string> = {}) {
  return exports.default.fetch(
    new Request(`${ORIGIN}${path}`, {
      headers: { Cookie: cookie, 'CF-Connecting-IP': ip(), ...headers },
      redirect: 'manual',
    }),
  );
}

function form(path: string, fields: string, cookie: string, extra: Record<string, string> = {}) {
  return exports.default.fetch(
    new Request(`${ORIGIN}${path}`, {
      method: 'POST',
      headers: {
        ...extra,
        ...SAME_ORIGIN,
        Cookie: cookie,
        'CF-Connecting-IP': ip(),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: fields,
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
  const start = await page('/signin?return=/prompts');
  const authorize = new URL(start.headers.get('Location') ?? '');
  const tx = cookieFrom(start, '__Host-signin');
  const code = `${uid}.${authorize.searchParams.get('code_challenge') ?? ''}`;
  const done = await page(
    `/callback?code=${encodeURIComponent(code)}&state=${authorize.searchParams.get('state') ?? ''}&iss=${encodeURIComponent('https://login.2earl.com')}`,
    tx,
  );
  return cookieFrom(done, '__Host-session');
}

describe('API tokens on the website', () => {
  it('creates a token once, stores only its fingerprint, lists and revokes it', async () => {
    const cookie = await signIn('user-1');
    expect((await page('/account/tokens')).status).toBe(302);
    const created = await form(
      '/account/tokens',
      'name=Backup+script&scopes=read&scopes=write&days=90',
      cookie,
    );
    const html = await created.text();
    const token = /(ps_[A-Za-z0-9_-]{40,})/.exec(html)?.[1] ?? '';
    expect(token).not.toBe('');
    expect(html).toContain('shown only now');
    const stored = await env.DB.prepare('SELECT * FROM api_tokens').all();
    expect(JSON.stringify(stored.results)).not.toContain(token);
    expect(stored.results[0]).toMatchObject({ name: 'Backup script', scopes: '["read","write"]' });

    const me = await json<{ token: { name: string; scopes: string[] } }>(
      await call('GET', '/me', token),
    );
    expect(me.token).toMatchObject({ name: 'Backup script', scopes: ['read', 'write'] });
    const list = await (await page('/account/tokens', cookie)).text();
    expect(list).toContain(token.slice(0, 9));
    expect(list).not.toContain(token);

    const id = (stored.results[0]?.id as string | undefined) ?? '';
    expect((await form(`/account/tokens/${id}/revoke`, '', cookie)).status).toBe(303);
    expect((await call('GET', '/me', token)).status).toBe(401);
  });

  it('refuses a token without a permission or a name', async () => {
    const cookie = await signIn('user-1');
    expect(await (await form('/account/tokens', 'name=x&days=90', cookie)).text()).toContain(
      'Choose at least one permission.',
    );
    expect(await count('api_tokens')).toBe(0);
  });
});

describe('the REST API', () => {
  it('needs a valid bearer token, and never takes a cookie', async () => {
    const none = await call('GET', '/prompts');
    expect(none.status).toBe(401);
    expect(none.headers.get('WWW-Authenticate')).toBe('Bearer realm="promptshare"');
    expect(await json<{ error: { code: string } }>(none)).toEqual({
      error: { code: 'unauthorized', message: expect.stringContaining('Bearer') as string },
    });
    expect((await call('GET', '/prompts', 'ps_madeup')).status).toBe(401);
    const cookie = await signIn('user-1');
    expect((await call('GET', '/prompts', '', undefined, { Cookie: cookie })).status).toBe(401);
    // Expired.
    const old = await tokenFor('user-1', ['read'], 30);
    await env.DB.prepare('UPDATE api_tokens SET expires_at = 1').run();
    expect((await call('GET', '/prompts', old)).status).toBe(401);
  });

  it('keeps each token to its permissions', async () => {
    const read = await tokenFor('user-1', ['read']);
    expect((await call('GET', '/prompts', read)).status).toBe(200);
    const refused = await call('POST', '/prompts', read, { title: 'T', body: 'B' });
    expect(refused.status).toBe(403);
    expect((await call('GET', '/sessions', read)).status).toBe(403);
    const write = await tokenFor('user-1', ['write']);
    expect((await call('GET', '/prompts', write)).status).toBe(200);
    expect((await call('GET', '/sessions', write)).status).toBe(403);
  });

  it('saves, finds by tag page by page, fills, changes, restores and deletes prompts', async () => {
    const token = await tokenFor('user-1', ['write']);
    const ids: string[] = [];
    for (const n of [1, 2, 3]) {
      const created = await call('POST', '/prompts', token, {
        title: `Review ${String(n)}`,
        body: 'Review {{diff}} for {{focus=security}}',
        tags: ['Review'],
      });
      expect(created.status).toBe(201);
      ids.push((await json<{ id: string }>(created)).id);
    }
    await call('POST', '/prompts', token, { title: 'Other', body: 'x', tags: ['misc'] });
    const first = await json<{ items: { title: string }[]; nextCursor: string }>(
      await call('GET', '/prompts?scope=mine&tag=review&limit=2', token),
    );
    expect(first.items).toHaveLength(2);
    const second = await json<{ items: unknown[]; nextCursor: string | null }>(
      await call('GET', `/prompts?scope=mine&tag=review&limit=2&cursor=${first.nextCursor}`, token),
    );
    expect(second).toMatchObject({ nextCursor: null });
    expect(second.items).toHaveLength(1);
    expect(await json(await call('GET', '/tags', token))).toEqual([
      { tag: 'review', prompts: 3, skills: 0 },
      { tag: 'misc', prompts: 1, skills: 0 },
    ]);

    const id = ids[0] ?? '';
    expect(
      await json(
        await call('POST', `/prompts/${id}/fill`, token, { values: { diff: 'the diff' } }),
      ),
    ).toEqual({ body: 'Review the diff for security', unfilled: [], unknown: [] });
    const changed = await call('PATCH', `/prompts/${id}`, token, { body: 'New text' });
    expect((await json<{ body: string }>(changed)).body).toBe('New text');
    const versions = await json<{ id: string }[]>(
      await call('GET', `/prompts/${id}/versions`, token),
    );
    expect(versions).toHaveLength(1);
    const restored = await call(
      'POST',
      `/prompts/${id}/versions/${versions[0]?.id ?? ''}/restore`,
      token,
    );
    expect((await json<{ body: string }>(restored)).body).toContain('{{diff}}');
    expect((await call('PATCH', `/prompts/${id}`, token, { title: '' })).status).toBe(400);
    expect((await call('POST', `/prompts/${id}`, token, {})).status).toBe(404);
    expect((await call('DELETE', `/prompts/${id}`, token)).status).toBe(204);
    expect((await call('GET', `/prompts/${id}`, token)).status).toBe(404);
    // Someone else's private prompt is not found.
    const other = await tokenFor('user-2', ['write']);
    expect((await call('GET', `/prompts/${ids[1] ?? ''}`, other)).status).toBe(404);
    expect((await call('DELETE', `/prompts/${ids[1] ?? ''}`, other)).status).toBe(404);
  });

  it('saves skills and serves one as SKILL.md, by ID or by name', async () => {
    const token = await tokenFor('user-1', ['write']);
    const created = await call('POST', '/skills', token, {
      name: 'release-notes',
      description: 'Writes release notes. Use when asked for release notes.',
      body: '# Steps\n\n1. Read the diff.\n',
    });
    expect(created.status).toBe(201);
    const file = await call('GET', '/skills/release-notes/SKILL.md', token);
    expect(file.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
    expect(await file.text()).toMatch(/^---\nname: release-notes\n/);
    const bad = await call('POST', '/skills', token, {
      name: 'Bad Name',
      description: 'x',
      body: 'y',
    });
    expect(bad.status).toBe(400);
    expect((await json<{ error: { message: string } }>(bad)).error.message).toContain('lowercase');
    expect((await call('POST', '/skills', token, { name: 'x' })).status).toBe(400);
  });

  it('works with sessions, and refuses a brief over a newer one', async () => {
    const token = await tokenFor('user-1', ['sessions']);
    const session = await json<{ id: string }>(
      await call('POST', '/sessions', token, { title: 'Trip planning' }),
    );
    const entry = await call('POST', `/sessions/${session.id}/entries`, token, {
      text: 'Book the hotel',
      kind: 'task',
    });
    expect(entry.status).toBe(201);
    expect((await json<{ writtenWith: string }>(entry)).writtenWith).toBe('Prompt Share API');
    const first = await call('PUT', `/sessions/${session.id}/brief`, token, {
      text: 'Goal: Lisbon',
      basedOn: null,
    });
    expect(first.status).toBe(200);
    const stale = await call('PUT', `/sessions/${session.id}/brief`, token, {
      text: 'Goal: Porto',
      basedOn: null,
    });
    expect(stale.status).toBe(409);
    const loaded = await json<{ brief: { text: string }; openTasks: unknown[] }>(
      await call('GET', `/sessions/${session.id}`, token),
    );
    expect(loaded.brief.text).toBe('Goal: Lisbon');
    expect(loaded.openTasks).toHaveLength(1);
    const found = await json<{ matches: unknown[] }>(
      await call('GET', `/sessions/${session.id}/search?q=hotel`, token),
    );
    expect(found.matches).toHaveLength(1);
    expect((await call('DELETE', `/sessions/${session.id}`, token)).status).toBe(204);
  });

  it('answers other sites: preflight, and calls with a token', async () => {
    const preflight = await call('OPTIONS', '/prompts', '', undefined, {
      Origin: 'https://tool.example',
      'Access-Control-Request-Method': 'POST',
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('Access-Control-Allow-Headers')).toContain('Authorization');
    const token = await tokenFor('user-1', ['write']);
    const created = await call(
      'POST',
      '/prompts',
      token,
      { title: 'T', body: 'B' },
      {
        Origin: 'https://tool.example',
        'Sec-Fetch-Site': 'cross-site',
      },
    );
    expect(created.status).toBe(201);
    expect(created.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });

  it('publishes its OpenAPI document and a guide that lists every endpoint', async () => {
    const doc = await json<{
      paths: Record<string, Record<string, unknown>>;
      components: { schemas: Record<string, unknown> };
    }>(await call('GET', '/openapi.json'));
    for (const e of ENDPOINTS)
      expect(doc.paths[e.path]?.[e.method.toLowerCase()], e.path).toBeTruthy();
    expect(Object.keys(doc.components.schemas)).toEqual(
      expect.arrayContaining(['Prompt', 'Skill', 'Entry', 'Error', 'PromptInput']),
    );
    const guide = await page('/api');
    expect(guide.headers.get('X-Robots-Tag')).toBeNull();
    const html = await guide.text();
    for (const e of ENDPOINTS) expect(html).toContain(`${e.method} ${e.path}`);
  });

  it('goes with the account', async () => {
    await tokenFor('user-1', ['read']);
    await deleteUserData(env.DB, 'user-1', 2_000);
    expect(await count('api_tokens')).toBe(0);
  });

  it('has the guide and the token page in Turkish', async () => {
    const cookie = await signIn('user-1');
    await form('/account/tokens', 'name=Script&scopes=read&days=30', cookie);
    const missing = collectMissing();
    await (await page('/api', '', { 'Accept-Language': 'tr' })).text();
    await (await page('/account/tokens', cookie, { 'Accept-Language': 'tr' })).text();
    await (
      await form('/account/tokens', 'name=Script&scopes=write&days=30', cookie, {
        'Accept-Language': 'tr',
      })
    ).text();
    await (await page('/account', cookie, { 'Accept-Language': 'tr' })).text();
    expect([...missing].filter((s) => !/^Script$/.test(s))).toEqual([]);
  });
});

describe('the MCP actions added with the API', () => {
  it('pages through search by tag, and lists tags', async () => {
    const client = await connect('user-1');
    for (const n of [1, 2, 3])
      await tool(client, 'save_prompt', { title: `P${String(n)}`, body: 'B', tags: ['work'] });
    const first = await tool(client, 'search_prompts', { scope: 'mine', tag: 'work', limit: 2 });
    expect(parsed<unknown[]>(first.texts)).toHaveLength(2);
    const cursor = parsed<{ nextCursor: string }>(first.texts, 1).nextCursor;
    const second = await tool(client, 'search_prompts', {
      scope: 'mine',
      tag: 'work',
      limit: 2,
      cursor,
    });
    expect(parsed<unknown[]>(second.texts)).toHaveLength(1);
    expect(second.texts).toHaveLength(1);
    expect(parsed((await tool(client, 'list_tags')).texts)).toEqual([
      { tag: 'work', prompts: 3, skills: 0 },
    ]);
  });

  it('gets a skill by name, gives a publish link without publishing', async () => {
    const client = await connect('user-1');
    const saved = parsed<{ id: string }>(
      (
        await tool(client, 'save_skill', {
          name: 'release-notes',
          description: 'Writes release notes.',
          body: 'Steps.',
        })
      ).texts,
    );
    const byName = await tool(client, 'get_skill', { id: 'release-notes' });
    expect(parsed<{ id: string }>(byName.texts).id).toBe(saved.id);
    const link = parsed<{ link: string }>(
      (await tool(client, 'get_publish_link', { kind: 'skill', id: saved.id, audience: 'web' }))
        .texts,
    );
    expect(link.link).toBe(`${ORIGIN}/skills/${saved.id}/publish?to=web`);
    expect(await count('skills', "visibility = 'private'")).toBe(1);
    // Not someone else's.
    expect(
      (
        await tool(await connect('user-2'), 'get_publish_link', {
          kind: 'skill',
          id: saved.id,
          audience: 'web',
        })
      ).error,
    ).toBe(true);
  });

  it('lists and stops shares, and lets a recipient remove what was shared', async () => {
    const owner = await connect('user-1');
    const { id } = parsed<{ id: string }>(
      (await tool(owner, 'save_prompt', { title: 'T', body: 'B' })).texts,
    );
    await env.DB.prepare(
      "INSERT INTO prompt_shares (id, prompt_id, owner_uid, recipient_uid, email, created_at) VALUES ('s1', ?, 'user-1', 'user-2', 'user-2@users.test', 1), ('s2', ?, 'user-1', 'user-3', 'user-3@users.test', 1)",
    )
      .bind(id, id)
      .run();
    const shares = parsed<{ id: string; email: string }[]>(
      (await tool(owner, 'list_shares', { kind: 'prompt', id })).texts,
    );
    expect(shares.map((s) => s.email).sort()).toEqual(['user-2@users.test', 'user-3@users.test']);
    expect((await tool(owner, 'stop_sharing', { kind: 'prompt', id, shareId: 's1' })).error).toBe(
      false,
    );
    const recipient = await connect('user-3');
    expect((await tool(recipient, 'list_shares', { kind: 'prompt', id })).error).toBe(true);
    expect((await tool(recipient, 'remove_shared_with_me', { kind: 'prompt', id })).error).toBe(
      false,
    );
    expect(await count('prompt_shares')).toBe(0);
  });
});
