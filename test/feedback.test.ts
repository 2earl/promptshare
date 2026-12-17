import { env, exports } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { deleteUserData, exportUserData } from '../src/account';
import { FEEDBACK_LIMITS, createFeedback } from '../src/feedback';
import { CHANGELOG } from '../src/web/changelog';
import { count, resetDatabase } from './helpers';

/** The changelog and the feedback board (docs/DESIGN.md §9e). */

const ORIGIN = 'https://promptshare.cc';
const SAME_ORIGIN = { Origin: ORIGIN, 'Sec-Fetch-Site': 'same-origin' };
const ip = () => `198.51.100.${String(Math.floor(Math.random() * 250))}`;

function get(path: string, cookie = '') {
  return exports.default.fetch(
    new Request(`${ORIGIN}${path}`, {
      headers: { Cookie: cookie, 'CF-Connecting-IP': ip() },
      redirect: 'manual',
    }),
  );
}

function post(path: string, fields: Record<string, string>, cookie = '') {
  return exports.default.fetch(
    new Request(`${ORIGIN}${path}`, {
      method: 'POST',
      headers: {
        ...SAME_ORIGIN,
        Cookie: cookie,
        'CF-Connecting-IP': ip(),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(fields),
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

beforeEach(async () => {
  await resetDatabase();
  await env.DB.batch(['signin_tx', 'web_sessions'].map((t) => env.DB.prepare(`DELETE FROM ${t}`)));
});

describe('changelog', () => {
  it('lists the changes newest first, and search engines may index it', async () => {
    const res = await get('/changelog');
    expect(res.status).toBe(200);
    expect(res.headers.get('X-Robots-Tag')).toBeNull();
    const html = await res.text();
    expect(html).toContain('<link rel="canonical" href="https://promptshare.cc/changelog">');
    const first = CHANGELOG[0];
    expect(html).toContain(first?.title ?? 'missing');
    const dates = CHANGELOG.map((e) => e.date);
    expect(dates).toEqual([...dates].sort().reverse());
    expect(html.indexOf(CHANGELOG[0]?.title ?? '')).toBeLessThan(
      html.indexOf(CHANGELOG[1]?.title ?? ''),
    );
    const turkish = await (await get('/changelog?lang=tr')).text();
    expect(turkish).toContain('Yenilikler');
    expect(turkish).toContain('18 Ara 2026');
  });

  it('is linked from every page', async () => {
    const html = await (await get('/')).text();
    expect(html).toContain('<a href="/changelog">Changelog</a>');
    expect(html).toContain('<a href="/feedback">Feedback</a>');
  });
});

describe('feedback board', () => {
  it('can be read signed out; posting and voting need an account', async () => {
    await createFeedback(env.DB, 'user-1', 10, { title: 'Dark mode for the editor', body: '' });
    const board = await (await get('/feedback')).text();
    expect(board).toContain('Dark mode for the editor');
    expect(board).toContain('Sign in to post and vote');
    const res = await post('/feedback', { title: 'x', body: '' });
    expect(res.status).toBe(302);
    expect(res.headers.get('Location')).toContain('/signin');
    expect(await count('feedback_posts')).toBe(1);
  });

  it('posts with the author’s vote, and a second person’s vote counts once', async () => {
    const ada = await signIn('user-ada');
    const res = await post('/feedback', { title: 'Folders for prompts', body: 'Please.' }, ada);
    expect(res.status).toBe(303);
    const location = res.headers.get('Location') ?? '';
    expect(location).toMatch(/^\/feedback\/[0-9a-f-]{36}\?done=posted$/);
    const id = location.split('/')[2]?.split('?')[0] ?? '';
    expect(await (await get(location, ada)).text()).toContain(
      'Posted. Your vote is on it already.',
    );

    const bob = await signIn('user-bob');
    await post(`/feedback/${id}/vote`, { return: '/feedback' }, bob);
    await post(`/feedback/${id}/vote`, { return: '/feedback' }, bob);
    await post(`/feedback/${id}/vote`, { return: '/feedback' }, bob);
    const row = await env.DB.prepare('SELECT votes FROM feedback_posts WHERE id = ?')
      .bind(id)
      .first<{ votes: number }>();
    expect(row?.votes).toBe(2);
    expect(await count('feedback_votes', 'post_id = ?', id)).toBe(2);
  });

  it('refuses empty and too long posts, and limits posts per day', async () => {
    const ada = await signIn('user-ada');
    expect((await post('/feedback', { title: '  ', body: '' }, ada)).status).toBe(400);
    expect(
      (await post('/feedback', { title: 'x'.repeat(FEEDBACK_LIMITS.title + 1), body: '' }, ada))
        .status,
    ).toBe(400);
    const now = Math.floor(Date.now() / 1000);
    for (let i = 0; i < FEEDBACK_LIMITS.perDay; i++) {
      await createFeedback(env.DB, 'user-ada', now - 60, { title: `Idea ${String(i)}`, body: '' });
    }
    const res = await post('/feedback', { title: 'One more', body: '' }, ada);
    expect(res.status).toBe(400);
    expect(await res.text()).toContain('in the last 24 hours');
  });

  it('lets admins answer, close and hide posts; closed posts take no new votes', async () => {
    const id = await createFeedback(env.DB, 'user-ada', 10, { title: 'Spam?', body: '' });
    const user = await signIn('user-bob');
    expect((await post(`/admin/feedback/${id}/answer`, { status: 'done' }, user)).status).toBe(404);
    const admin = await signIn('admin-ann!aal2');
    expect(
      (await post(`/admin/feedback/${id}/answer`, { status: 'done', answer: 'Shipped.' }, admin))
        .status,
    ).toBe(303);
    const page = await (await get(`/feedback/${id}`)).text();
    expect(page).toContain('Answer from Prompt Share');
    expect(page).toContain('Shipped.');
    await post(`/feedback/${id}/vote`, {}, user);
    expect(await count('feedback_votes', 'post_id = ?', id)).toBe(1);

    await post(`/admin/feedback/${id}/hide`, { hidden: 'yes' }, admin);
    expect((await get(`/feedback/${id}`)).status).toBe(404);
    expect(await (await get('/feedback')).text()).not.toContain('Spam?');
    // Its author still sees it, marked as hidden.
    const author = await signIn('user-ada');
    expect(await (await get(`/feedback/${id}`, author)).text()).toContain(
      'An admin hid this post.',
    );
    expect(await count('audit_events', "event = 'admin.feedback_hidden'")).toBe(1);
  });

  it('lets authors delete their own posts, and nobody else’s', async () => {
    const id = await createFeedback(env.DB, 'user-ada', 10, { title: 'Mine', body: '' });
    const bob = await signIn('user-bob');
    expect((await post(`/feedback/${id}/delete`, {}, bob)).status).toBe(404);
    const ada = await signIn('user-ada');
    expect((await post(`/feedback/${id}/delete`, {}, ada)).status).toBe(303);
    expect(await count('feedback_posts')).toBe(0);
    expect(await count('feedback_votes')).toBe(0);
  });

  it('is part of account export and deletion', async () => {
    const id = await createFeedback(env.DB, 'user-ada', 10, { title: 'Export me', body: '' });
    const other = await createFeedback(env.DB, 'user-bob', 10, { title: 'Theirs', body: '' });
    await env.DB.prepare('INSERT INTO feedback_votes (post_id, uid, created_at) VALUES (?, ?, 1)')
      .bind(other, 'user-ada')
      .run();
    const exported = await exportUserData(env.DB, env.STATE_ENCRYPTION_KEY, 'user-ada');
    expect(exported.feedbackPosts).toMatchObject([{ id, title: 'Export me', votes: 1 }]);
    expect(exported.feedbackVotes).toHaveLength(2);
    await deleteUserData(env.DB, 'user-ada', 20);
    expect(await count('feedback_posts', 'author_uid = ?', 'user-ada')).toBe(0);
    expect(await count('feedback_votes', 'uid = ?', 'user-ada')).toBe(0);
    const theirs = await env.DB.prepare('SELECT votes FROM feedback_posts WHERE id = ?')
      .bind(other)
      .first<{ votes: number }>();
    expect(theirs?.votes).toBe(1);
  });
});
