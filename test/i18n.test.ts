import { env, exports } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { collectMissing } from '../src/web/i18n';
import { resetDatabase } from './helpers';

/** Languages: promptshare.cc in English and Turkish (docs/DESIGN.md "Languages"). */

const ORIGIN = 'https://promptshare.cc';
const ip = () => `198.51.100.${String(Math.floor(Math.random() * 250))}`;

function get(path: string, headers: Record<string, string> = {}) {
  return exports.default.fetch(
    new Request(`${ORIGIN}${path}`, {
      headers: { 'CF-Connecting-IP': ip(), ...headers },
      redirect: 'manual',
    }),
  );
}

beforeEach(async () => {
  await resetDatabase();
  await env.DB.batch(
    ['signin_tx', 'web_sessions', 'messages'].map((t) => env.DB.prepare(`DELETE FROM ${t}`)),
  );
});

describe('languages', () => {
  it('serves Turkish to a Turkish browser, and English otherwise', async () => {
    const turkish = await get('/', { 'Accept-Language': 'tr-TR,tr;q=0.9' });
    const html = await turkish.text();
    expect(turkish.headers.get('Content-Language')).toBe('tr');
    expect(html).toContain('<html lang="tr">');
    expect(html).toContain('Her asistanda kullanın.');
    expect(html).toContain('href="https://2earl.com/tr/privacy"');
    const english = await (await get('/')).text();
    expect(english).toContain('<html lang="en">');
    expect(english).toContain('Use it in every assistant.');
  });

  it('remembers ?lang= and passes it to login.2earl.com', async () => {
    const chosen = await get('/?lang=tr');
    expect(chosen.headers.getSetCookie().join()).toContain('__Host-lang=tr');
    const signIn = await get('/signin', { Cookie: '__Host-lang=tr' });
    expect(signIn.headers.get('Location')).toContain('ui_locales=tr');
  });

  it('lets search engines index the start page and How to connect, and nothing else', async () => {
    for (const path of ['/', '/connect', '/?lang=tr', '/sitemap.xml', '/robots.txt']) {
      expect((await get(path)).headers.get('X-Robots-Tag'), path).toBeNull();
    }
    for (const path of ['/contact', '/report', '/prompts', '/explore', '/nope', '/app.css']) {
      expect((await get(path)).headers.get('X-Robots-Tag'), path).toBe('noindex, nofollow');
    }
    // The same answer to HEAD, and when the crawler already has the file (304).
    const head = (path: string, headers: Record<string, string> = {}, method = 'HEAD') =>
      exports.default.fetch(new Request(`https://promptshare.cc${path}`, { method, headers }));
    for (const path of ['/', '/connect', '/sitemap.xml']) {
      expect((await head(path)).headers.get('X-Robots-Tag'), `HEAD ${path}`).toBeNull();
    }
    const etag = (await get('/sitemap.xml')).headers.get('ETag') ?? '';
    const unchanged = await head('/sitemap.xml', { 'If-None-Match': etag }, 'GET');
    expect(unchanged.status).toBe(304);
    expect(unchanged.headers.get('X-Robots-Tag')).toBeNull();
    expect((await head('/contact')).headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
    const robots = await (await get('/robots.txt')).text();
    expect(robots).toContain('Sitemap: https://promptshare.cc/sitemap.xml');
    expect(robots).toContain('Content-Signal: search=yes, ai-input=yes, ai-train=yes');
    expect(robots).not.toMatch(/^Disallow: \/$/m);
    const sitemap = await (await get('/sitemap.xml')).text();
    expect(sitemap).toContain('<loc>https://promptshare.cc/connect</loc>');
  });

  it('gives each language of an indexed page its own address, description and preview', async () => {
    const english = await (await get('/connect')).text();
    expect(english).toContain('<link rel="canonical" href="https://promptshare.cc/connect">');
    expect(english).toContain('hreflang="tr" href="https://promptshare.cc/connect?lang=tr"');
    expect(english).toContain('<meta name="description" content="Add Prompt Share to Claude');
    expect(english).toContain(
      '<title>How to connect Claude, ChatGPT, Codex, Gemini and Antigravity · Prompt Share</title>',
    );
    const turkish = await (await get('/?lang=tr')).text();
    expect(turkish).toContain('<link rel="canonical" href="https://promptshare.cc/?lang=tr">');
    expect(turkish).toContain('<meta name="description" content="Yeniden kullandığınız');
    expect(turkish).toContain('<meta property="og:description" content="Yeniden kullandığınız');
    expect(turkish).toContain('<meta property="og:locale" content="tr_TR">');
    const data = /<script type="application\/ld\+json">(.*?)<\/script>/s.exec(turkish)?.[1] ?? '';
    expect((JSON.parse(data) as { '@graph': { name: string }[] })['@graph'][0]?.name).toBe(
      'Prompt Share',
    );
    // Pages that stay out of search results carry none of it.
    expect(await (await get('/contact')).text()).not.toContain('rel="canonical"');
  });

  it('has every sentence of the public pages', async () => {
    const missing = collectMissing();
    for (const path of ['/', '/connect', '/contact', '/report', '/release-notes', '/nope']) {
      await get(path, { 'Accept-Language': 'tr' });
    }
    expect([...missing]).toEqual([]);
  });
});
