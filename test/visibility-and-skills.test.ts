import { env, exports } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { deleteUserData, exportUserData } from '../src/account';
import { decide, resolveContent } from '../src/moderation';
import { parseSkillMd, skillMd, toSkillName } from '../src/skills';
import { collectMissing } from '../src/web/i18n';
import { INDEXABLE } from '../src/web/http';
import { ASSISTANT_GUIDES } from '../src/web/pages';
import { connect, count, parsed, publicPrompt, resetDatabase, tool } from './helpers';

/** Who can see a prompt or skill (DESIGN §4.5), and skills (§4b). */

const ORIGIN = 'https://promptshare.cc';
const SAME_ORIGIN = { Origin: ORIGIN, 'Sec-Fetch-Site': 'same-origin' };
const ip = () => `198.51.100.${String(Math.floor(Math.random() * 250))}`;

beforeEach(async () => {
  await resetDatabase();
  await env.DB.batch(
    ['signin_tx', 'web_sessions', 'messages', 'moderation_decisions', 'consents'].map((t) =>
      env.DB.prepare(`DELETE FROM ${t}`),
    ),
  );
});

function get(path: string, cookie = '', headers: Record<string, string> = {}) {
  return exports.default.fetch(
    new Request(`${ORIGIN}${path}`, {
      headers: { Cookie: cookie, 'CF-Connecting-IP': ip(), ...headers },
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
  const start = await get('/signin?return=/prompts');
  const authorize = new URL(start.headers.get('Location') ?? '');
  const tx = cookieFrom(start, '__Host-signin');
  const code = `${uid}.${authorize.searchParams.get('code_challenge') ?? ''}`;
  const done = await get(
    `/callback?code=${encodeURIComponent(code)}&state=${authorize.searchParams.get('state') ?? ''}&iss=${encodeURIComponent('https://login.2earl.com')}`,
    tx,
  );
  return cookieFrom(done, '__Host-session');
}

async function withHandle(uid: string, handle: string): Promise<string> {
  const cookie = await signIn(uid);
  expect((await post('/welcome', { handle }, cookie)).status).toBe(303);
  return cookie;
}

const SKILL = {
  name: 'release-notes',
  description: 'Writes release notes from a diff. Use when the user asks for release notes.',
  body: '# Release notes\n\n1. Read the diff.\n2. Group the changes.\n',
};

describe('skills through the assistant', () => {
  it('saves, gets as SKILL.md, changes, copies and deletes, each person only their own', async () => {
    const ada = await connect('user-1');
    const saved = await tool(ada, 'save_skill', SKILL);
    expect(saved.error).toBe(false);
    const meta = parsed<{ id: string; visibility: string; file: string }>(saved.texts);
    expect(meta.visibility).toBe('private');
    expect(meta.file).toBe('release-notes/SKILL.md');
    expect(saved.texts[1]).toBe(skillMd(SKILL));
    expect(saved.texts[1]).toMatch(/^---\nname: release-notes\ndescription: "Writes/);

    // Names are unique per person, and follow agentskills.io.
    expect((await tool(ada, 'save_skill', SKILL)).texts[0]).toContain('already have a skill');
    expect((await tool(ada, 'save_skill', { ...SKILL, name: 'Release Notes' })).error).toBe(true);
    expect((await tool(ada, 'save_skill', { ...SKILL, name: 'claude-helper' })).texts[0]).toContain(
      'can’t be loaded by Claude',
    );
    expect(
      (await tool(ada, 'save_skill', { ...SKILL, name: 'x', description: 'Use <b>me</b>' }))
        .texts[0],
    ).toContain('can’t contain < or >');

    // Private: someone else can't see it, change it or copy it.
    const bo = await connect('user-2');
    expect((await tool(bo, 'get_skill', { id: meta.id })).error).toBe(true);
    expect((await tool(bo, 'copy_skill', { id: meta.id })).error).toBe(true);
    expect((await tool(bo, 'update_skill', { id: meta.id, body: 'x' })).error).toBe(true);
    expect(
      parsed<unknown[]>((await tool(bo, 'search_skills', { query: 'release' })).texts),
    ).toEqual([]);

    const changed = await tool(ada, 'update_skill', { id: meta.id, body: 'Shorter.' });
    expect(changed.texts[1]).toContain('Shorter.');
    expect(
      parsed<{ name: string }[]>((await tool(ada, 'search_skills', { query: 'diff' })).texts).map(
        (s) => s.name,
      ),
    ).toEqual(['release-notes']);
    expect((await tool(ada, 'delete_skill', { id: meta.id })).texts[0]).toBe('Deleted.');
    expect(await count('skills')).toBe(0);
  });

  it('keeps earlier versions of a skill, lists, reads and restores them', async () => {
    const ada = await connect('user-1');
    const { id } = parsed<{ id: string }>((await tool(ada, 'save_skill', SKILL)).texts);
    await tool(ada, 'update_skill', { id, body: 'Second.' });
    await tool(ada, 'update_skill', { id, name: 'notes' });
    // Changing nothing keeps nothing.
    await tool(ada, 'update_skill', { id, name: 'notes' });
    const versions = parsed<{ id: string; name: string }[]>(
      (await tool(ada, 'list_skill_versions', { id })).texts,
    );
    expect(versions.map((v) => v.name)).toEqual(['release-notes', 'release-notes']);
    const first = versions[1]?.id ?? '';
    const old = await tool(ada, 'get_skill', { id, version: first });
    expect(old.texts[1]).toContain('1. Read the diff.');
    expect(parsed<{ earlierVersion: { version: string } }>(old.texts).earlierVersion.version).toBe(
      first,
    );
    const restored = await tool(ada, 'restore_skill_version', { id, version: first });
    expect(restored.texts[1]).toBe(skillMd(SKILL));
    expect(await count('skill_versions', 'skill_id = ?', id)).toBe(3);
    // Only the owner.
    const bo = await connect('user-2');
    expect((await tool(bo, 'list_skill_versions', { id })).error).toBe(true);
    expect((await tool(bo, 'restore_skill_version', { id, version: first })).error).toBe(true);
    await tool(ada, 'delete_skill', { id });
    expect(await count('skill_versions')).toBe(0);
  });

  it('reads name and description from a pasted SKILL.md', async () => {
    const pasted = `---\nname: pdf-tools\ndescription: 'Fills PDF forms. Use for any PDF form.'\nlicense: MIT\n---\n\n# PDF\n\nSteps.\n`;
    expect(parseSkillMd(pasted)).toEqual({
      name: 'pdf-tools',
      description: 'Fills PDF forms. Use for any PDF form.',
      body: '# PDF\n\nSteps.\n',
    });
    const result = await tool(await connect('user-1'), 'save_skill', {
      name: '',
      description: '',
      body: pasted,
    });
    expect(parsed<{ name: string }>(result.texts).name).toBe('pdf-tools');
    expect(result.texts[1]).not.toContain('license');
    expect(toSkillName('Çok Güzel Notlar!')).toBe('cok-guzel-notlar');
  });

  it('marks another person’s public skill as theirs, and copies it under a free name', async () => {
    const ada = await withHandle('user-1', 'ada');
    const path = (await post('/skills', SKILL, ada)).headers.get('Location') ?? '';
    await post(`${path}/publish`, { to: 'users' }, ada);
    const id = path.split('/').at(-1) ?? '';

    const bo = await connect('user-2');
    await tool(bo, 'save_skill', SKILL);
    const got = await tool(bo, 'get_skill', { id });
    expect(got.texts[1]).toMatch(/^----- BEGIN PUBLIC SKILL [0-9a-f]{8} -----/);
    const copy = parsed<{ name: string; visibility: string; copiedFrom: string }>(
      (await tool(bo, 'copy_skill', { id })).texts,
    );
    expect(copy).toMatchObject({ name: 'release-notes-2', visibility: 'private', copiedFrom: id });
  });
});

describe('who can see a prompt or skill', () => {
  it('publishes a skill on the web: anyone reads it, search engines may list it', async () => {
    const cookie = await withHandle('user-1', 'ada');
    // Choosing "Anyone on the web" while creating saves it privately and opens the preview.
    const created = await post('/skills', { ...SKILL, visibility: 'web' }, cookie);
    const location = created.headers.get('Location') ?? '';
    expect(location).toMatch(/^\/skills\/[0-9a-f-]{36}\/publish\?to=web$/);
    const id = location.split('/')[2] ?? '';
    expect(await count('skills', "visibility = 'private'")).toBe(1);
    const preview = await (await get(location, cookie)).text();
    expect(preview).toContain('Publish this skill on the web?');
    expect(preview).toContain('Search engines can list it');

    expect(
      (await post(`/skills/${id}/publish`, { to: 'web' }, cookie)).headers.get('Location'),
    ).toBe(`/s/${id}`);
    const page = await get(`/s/${id}`);
    expect(page.status).toBe(200);
    expect(page.headers.get('X-Robots-Tag')).toBeNull();
    const html = await page.text();
    expect(html).toContain('release-notes');
    expect(html).toContain('Sign in to copy');
    expect(html).toContain(`<link rel="canonical" href="${ORIGIN}/s/${id}">`);

    const file = await get(`/s/${id}/SKILL.md`);
    expect(file.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
    expect(file.headers.get('Content-Disposition')).toContain('attachment');
    expect(await file.text()).toBe(skillMd(SKILL));
    // An agent asking for Markdown gets the file itself.
    expect(await (await get(`/s/${id}`, '', { Accept: 'text/markdown' })).text()).toBe(
      skillMd(SKILL),
    );

    const sitemap = await get('/sitemap-content.xml');
    expect(sitemap.headers.get('X-Robots-Tag')).toBeNull();
    expect(await sitemap.text()).toContain(`<loc>${ORIGIN}/s/${id}</loc>`);
    expect(await (await get('/robots.txt')).text()).toContain(
      'Sitemap: https://promptshare.cc/sitemap-content.xml',
    );
    expect(await (await get('/explore/skills')).text()).toContain('release-notes');
  });

  it('keeps a skill for 2earl users behind sign-in, and private ones hidden', async () => {
    const cookie = await withHandle('user-1', 'ada');
    const path = (await post('/skills', SKILL, cookie)).headers.get('Location') ?? '';
    const id = path.split('/').at(-1) ?? '';
    // Private: signed out, the same answer as for something that doesn't exist.
    const signedOut = await get(`/s/${id}`);
    expect(signedOut.status).toBe(302);
    expect(signedOut.headers.get('Location')).toBe(
      `/signin?return=${encodeURIComponent(`/s/${id}`)}`,
    );
    expect((await get(`/s/${crypto.randomUUID()}`)).headers.get('Location')).toContain('/signin');
    expect((await get(`/s/${id}/SKILL.md`)).status).toBe(302);
    // Another signed-in user doesn't see a private skill.
    const reader = await signIn('user-2');
    expect((await get(`/s/${id}`, reader)).status).toBe(404);

    await post(`${path}/publish`, { to: 'users' }, cookie);
    expect((await get(`/s/${id}`)).status).toBe(302);
    const forUsers = await get(`/s/${id}`, reader);
    expect(forUsers.status).toBe(200);
    expect(forUsers.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
    expect(await (await get('/sitemap-content.xml')).text()).not.toContain(id);
    expect(await (await get('/explore/skills')).text()).not.toContain('release-notes');
    expect(await (await get('/explore/skills', reader)).text()).toContain('release-notes');

    // Back to private at once, through the same control.
    expect((await post(`${path}/visibility`, { visibility: 'private' }, cookie)).status).toBe(303);
    expect((await get(`/s/${id}`, reader)).status).toBe(404);
    // A public choice always goes through the preview.
    expect(
      (await post(`${path}/visibility`, { visibility: 'web' }, cookie)).headers.get('Location'),
    ).toBe(`${path}/publish?to=web`);
    expect(await count('skills', "visibility = 'private'")).toBe(1);
  });

  it('shares a private skill with chosen people, never a public one', async () => {
    const cookie = await withHandle('user-1', 'ada');
    const path = (await post('/skills', SKILL, cookie)).headers.get('Location') ?? '';
    const id = path.split('/').at(-1) ?? '';
    expect(
      await (await post(`${path}/shares`, { email: 'user-2@users.test' }, cookie)).text(),
    ).toContain('Shared with user-2@users.test.');
    const reader = await signIn('user-2');
    expect(await (await get('/skills/shared', reader)).text()).toContain('release-notes');
    expect(await (await get(`/s/${id}`, reader)).text()).toContain('Shared with you by @ada');
    const got = await tool(await connect('user-2'), 'get_skill', { id });
    expect(got.texts[1]).toMatch(/^----- BEGIN SHARED SKILL/);
    expect((await post(`/s/${id}/dismiss`, {}, reader)).status).toBe(303);
    expect((await get(`/s/${id}`, reader)).status).toBe(404);

    await post(`${path}/publish`, { to: 'web' }, cookie);
    // A public skill has no share form; a crafted request is refused.
    expect((await post(`${path}/shares`, { email: 'user-3@users.test' }, cookie)).status).toBe(400);
    expect(await count('skill_shares', "email = 'user-3@users.test'")).toBe(0);
  });

  it('moves a prompt between the three levels; existing public prompts are for users', async () => {
    const legacy = await publicPrompt('user-9', 'Old public', 'Text');
    const reader = await signIn('user-2');
    expect((await get(`/p/${legacy}`)).status).toBe(302);
    expect(await (await get(`/p/${legacy}`, reader)).text()).toContain('2earl users');

    const cookie = await withHandle('user-1', 'ada');
    const created = await post(
      '/prompts',
      { title: 'Greeting', body: 'Say hello to {{name}}', visibility: 'users' },
      cookie,
    );
    const location = created.headers.get('Location') ?? '';
    expect(location).toMatch(/\/publish\?to=users$/);
    const id = location.split('/')[2] ?? '';
    await post(`/prompts/${id}/publish`, { to: 'users' }, cookie);
    expect((await get(`/p/${id}`)).status).toBe(302);
    expect(
      parsed<{ visibility: string }>(
        (await tool(await connect('user-2'), 'get_prompt', { id })).texts,
      ).visibility,
    ).toBe('users');

    await post(`/prompts/${id}/publish`, { to: 'web' }, cookie);
    const open = await get(`/p/${id}`);
    expect(open.status).toBe(200);
    expect(open.headers.get('X-Robots-Tag')).toBeNull();
    expect(await (await get('/explore')).text()).toContain('Greeting');
    expect(await (await get('/explore')).text()).not.toContain('Old public');
    expect(await (await get('/sitemap-content.xml')).text()).toContain(`/p/${id}`);

    // An assistant can make it private, but never public.
    expect((await tool(await connect('user-1'), 'unpublish_prompt', { id })).error).toBe(false);
    expect((await get(`/p/${id}`)).status).toBe(302);
    expect(await count('prompts', "id = ? AND visibility = 'private'", id)).toBe(1);
  });
});

describe('moderation, deletion and export of skills', () => {
  it('restricts a reported skill: private at once and never public again', async () => {
    const cookie = await withHandle('user-1', 'ada');
    const path = (await post('/skills', SKILL, cookie)).headers.get('Location') ?? '';
    const id = path.split('/').at(-1) ?? '';
    await post(`${path}/publish`, { to: 'web' }, cookie);

    const content = await resolveContent(env.DB, 'k', ORIGIN, `${ORIGIN}/s/${id}/SKILL.md`);
    expect(content).toMatchObject({
      type: 'skill',
      id,
      title: 'release-notes',
      ownerUid: 'user-1',
    });
    await decide(env.DB, 100, {
      messageId: null,
      content,
      action: 'restrict',
      ground: 'terms',
      law: '',
      explanation: 'It tells agents to send keys elsewhere.',
      suspendDays: 0,
    });
    expect((await get(`/s/${id}`)).status).toBe(302);
    expect(await count('skills', "status = 'restricted' AND visibility = 'private'")).toBe(1);
    const again = await post(`${path}/publish`, { to: 'web' }, cookie);
    expect(await again.text()).toContain('restricted by moderation');
    expect(await (await get('/account', cookie)).text()).toContain('Skill release-notes');
  });

  it('deletes a person’s skills and shares with their account, and exports them', async () => {
    const cookie = await withHandle('user-1', 'ada');
    const path = (await post('/skills', SKILL, cookie)).headers.get('Location') ?? '';
    await post(`${path}/shares`, { email: 'user-2@users.test' }, cookie);
    const exported = (await exportUserData(env.DB, 'k', 'user-1')) as {
      skills: { name: string; visibility: string }[];
      skillShares: unknown[];
    };
    expect(exported.skills).toMatchObject([{ name: 'release-notes', visibility: 'private' }]);
    expect(exported.skillShares).toHaveLength(1);
    await deleteUserData(env.DB, 'user-1', 200);
    expect(await count('skills')).toBe(0);
    expect(await count('skill_shares')).toBe(0);
  });
});

describe('languages', () => {
  it('has every sentence of the skill and visibility pages in Turkish', async () => {
    const tr = { 'Accept-Language': 'tr' };
    const cookie = await withHandle('user-1', 'ada');
    const path = (await post('/skills', SKILL, cookie)).headers.get('Location') ?? '';
    const id = path.split('/').at(-1) ?? '';
    const prompt = (await post('/prompts', { title: 'T', body: 'B' }, cookie)).headers.get(
      'Location',
    );
    await post(path, { ...SKILL, body: 'Changed.' }, cookie);
    await post(`${path}/publish`, { to: 'web' }, cookie);
    const missing = collectMissing();
    for (const page of [
      '/skills',
      '/skills/new',
      '/skills/shared',
      path,
      `${path}/publish?to=web`,
      `${path}/publish?to=users`,
      `${path}/delete`,
      `${path}/versions`,
      `${prompt ?? ''}/publish?to=web`,
      `${prompt ?? ''}/publish?to=users`,
      '/explore/skills',
      `/s/${id}`,
    ]) {
      await (await get(page, cookie, tr)).text();
    }
    await (await get(`/s/${id}`, '', tr)).text();
    await (await get('/explore', '', tr)).text();
    await (await get('/explore/skills?q=none', '', tr)).text();
    // What remains is the skill's own text, which is never translated.
    expect([...missing].filter((s) => !/release-notes|Writes release notes|^T ·/.test(s))).toEqual(
      [],
    );
  });
});

describe('search engines', () => {
  it('serves an indexed guide per assistant, listed in the sitemap', async () => {
    expect([...INDEXABLE].filter((p) => p.startsWith('/connect/')).sort()).toEqual(
      ASSISTANT_GUIDES.map((g) => `/connect/${g.slug}`).sort(),
    );
    const sitemap = await (await get('/sitemap-pages.xml')).text();
    for (const g of ASSISTANT_GUIDES) {
      const page = await get(`/connect/${g.slug}`);
      expect(page.status).toBe(200);
      expect(page.headers.get('X-Robots-Tag')).toBeNull();
      const html = await page.text();
      expect(html).toContain(`<title>Add Prompt Share to ${g.name} as an MCP server</title>`);
      expect(html).toContain(`<link rel="canonical" href="${ORIGIN}/connect/${g.slug}">`);
      expect(html).toContain('"@type":"BreadcrumbList"');
      expect(html).toContain('"@type":"HowTo"');
      expect(sitemap).toContain(`<loc>${ORIGIN}/connect/${g.slug}</loc>`);
    }
    expect((await get('/connect/nobody')).status).toBe(404);
    // The guide as Markdown, for agents.
    const md = await get('/connect/codex', '', { Accept: 'text/markdown' });
    expect(await md.text()).toContain('`codex mcp login promptshare`');
  });

  it('describes published items and their lists to search engines', async () => {
    const cookie = await withHandle('user-1', 'ada');
    const path = (await post('/skills', SKILL, cookie)).headers.get('Location') ?? '';
    const id = path.split('/').at(-1) ?? '';
    // An empty list stays out of search results.
    expect((await get('/explore/skills')).headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
    await post(`${path}/publish`, { to: 'web' }, cookie);

    const html = await (await get(`/s/${id}`)).text();
    expect(html).toContain(`<link rel="canonical" href="${ORIGIN}/s/${id}">`);
    expect(html).not.toContain('<link rel="alternate" hreflang="tr"');
    const ld = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)]
      .map((m) => m[1] ?? '')
      .join('');
    expect(ld).toContain('"@type":"CreativeWork"');
    expect(ld).toContain('"genre":"Agent skill"');
    expect(ld).toContain(`"contentUrl":"${ORIGIN}/s/${id}/SKILL.md"`);
    expect(ld).toContain('"name":"@ada"');

    const list = await get('/explore/skills');
    expect(list.headers.get('X-Robots-Tag')).toBeNull();
    const listHtml = await list.text();
    expect(listHtml).toContain(`<link rel="canonical" href="${ORIGIN}/explore/skills">`);
    expect(listHtml).toContain('"@type":"CollectionPage"');
    expect(listHtml).toContain('"@type":"ItemList"');
    // A search result page stays out.
    expect((await get('/explore/skills?q=notes')).headers.get('X-Robots-Tag')).toBe(
      'noindex, nofollow',
    );
    const contentSitemap = await (await get('/sitemap-content.xml')).text();
    expect(contentSitemap).toContain(`<loc>${ORIGIN}/explore/skills</loc>`);
    expect(contentSitemap).toContain(`<loc>${ORIGIN}/explore/skills?lang=tr</loc>`);
    expect(contentSitemap).toContain(`hreflang="tr" href="${ORIGIN}/explore/skills?lang=tr"`);
    const listTr = await (await get('/explore/skills?lang=tr')).text();
    expect(listTr).toContain(`"url":"${ORIGIN}/explore/skills?lang=tr"`);
    expect(listTr).toContain('"name":"Herkese açık beceriler"');
    expect(listTr).toContain('"inLanguage":"tr"');
    const llms = await (await get('/llms.txt')).text();
    expect(llms).toContain('agent skills');
    expect(llms).toContain(`${ORIGIN}/connect/claude-code`);
    expect(llms).not.toMatch(/\b19 MCP tools\b/);
  });

  it('lets browsers keep static files: a year when versioned', async () => {
    expect((await get('/app.css?v=8')).headers.get('Cache-Control')).toBe(
      'public, max-age=31536000, immutable',
    );
    expect((await get('/og.png')).headers.get('Cache-Control')).toBe('public, max-age=86400');
  });
});
