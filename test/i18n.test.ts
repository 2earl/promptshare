import { env, exports } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { collectMissing } from '../src/web/i18n';
import { INDEXABLE, INDEXNOW_KEY, INDEXNOW_KEY_PATH, PUBLIC_MEDIA } from '../src/web/http';
import { ASSISTANT_GUIDES } from '../src/web/pages';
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
    expect(english).toContain(
      '<h1>Prompt Share: write a prompt once.<br>Use it in every assistant.</h1>',
    );
    // Footer language switcher uses the canonical English path instead of a duplicate ?lang=en.
    expect(english).toContain(
      '<a href="/" lang="en" translate="no" aria-current="true">English</a>',
    );
    expect(english).not.toContain('href="/?lang=en"');
    // On Turkish pages, switching back to English uses rel="nofollow" so crawlers skip ?lang=en.
    expect(html).toContain(
      '<a href="/?lang=en" lang="en" translate="no" rel="nofollow">English</a>',
    );
  });

  it('remembers ?lang= and passes it to login.2earl.com', async () => {
    const chosen = await get('/?lang=tr');
    expect(chosen.headers.getSetCookie().join()).toContain('__Host-lang=tr');
    const signIn = await get('/signin', { Cookie: '__Host-lang=tr' });
    expect(signIn.headers.get('Location')).toContain('ui_locales=tr');
  });

  it('lets search engines index the start page and How to connect, and nothing else', async () => {
    for (const path of [
      '/',
      '/connect',
      '/compare',
      '/api',
      '/changelog',
      '/?lang=tr',
      '/sitemap.xml',
      '/sitemap-pages.xml',
      '/robots.txt',
      '/llms.txt',
      '/pricing.md',
      INDEXNOW_KEY_PATH,
    ]) {
      expect((await get(path)).headers.get('X-Robots-Tag'), path).toBeNull();
    }
    for (const path of [
      '/contact',
      '/report',
      '/prompts',
      '/explore',
      '/feedback',
      '/nope',
      '/app.css',
    ]) {
      expect((await get(path)).headers.get('X-Robots-Tag'), path).toBe('noindex, nofollow');
    }
    // The same answer to HEAD, and when the crawler already has the file (304).
    const head = (path: string, headers: Record<string, string> = {}, method = 'HEAD') =>
      exports.default.fetch(new Request(`https://promptshare.cc${path}`, { method, headers }));
    for (const path of [
      '/',
      '/connect',
      '/compare',
      '/api',
      '/sitemap.xml',
      '/sitemap-pages.xml',
      '/robots.txt',
      '/llms.txt',
      '/pricing.md',
      INDEXNOW_KEY_PATH,
    ]) {
      expect((await head(path)).headers.get('X-Robots-Tag'), `HEAD ${path}`).toBeNull();
    }
    for (const path of ['/sitemap.xml', '/sitemap-pages.xml']) {
      const res = await get(path);
      expect(res.headers.get('Content-Type'), path).toBe('application/xml; charset=utf-8');
      expect(res.headers.get('Cache-Control'), path).toBe('public, max-age=3600');
      expect(res.headers.get('Content-Language'), path).toBeNull();
      expect(res.headers.get('Vary'), path).toBeNull();
      expect(res.headers.get('Cross-Origin-Resource-Policy'), path).toBe('cross-origin');
      const etag = res.headers.get('ETag') ?? '';
      const unchanged = await head(path, { 'If-None-Match': etag }, 'GET');
      expect(unchanged.status, path).toBe(304);
      expect(unchanged.headers.get('X-Robots-Tag'), path).toBeNull();
    }
    expect((await head('/contact')).headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
    const robotsRes = await get('/robots.txt');
    expect(robotsRes.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
    expect(robotsRes.headers.get('Content-Language')).toBeNull();
    expect(robotsRes.headers.get('Vary')).toBeNull();
    const robots = await robotsRes.text();
    expect(robots).toContain('Sitemap: https://promptshare.cc/sitemap.xml');
    expect(robots).toContain('Disallow: /api/v1/');
    expect(robots).toContain('Content-Signal: search=yes, ai-input=yes, ai-train=yes');
    expect(robots).not.toMatch(/^Disallow: \/$/m);
    const sitemapIndex = await (await get('/sitemap.xml')).text();
    expect(sitemapIndex).toContain('<sitemapindex');
    expect(sitemapIndex).toContain('<loc>https://promptshare.cc/sitemap-pages.xml</loc>');
    expect(sitemapIndex).toContain('<loc>https://promptshare.cc/sitemap-content.xml</loc>');
    const pagesSitemap = await (await get('/sitemap-pages.xml')).text();
    const urls = [...pagesSitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => m[1] ?? '');
    expect(urls.length).toBe(INDEXABLE.size * 2);
    for (const block of urls) expect(block).toContain('<lastmod>');
    for (const path of INDEXABLE) {
      expect(pagesSitemap).toContain(`<loc>${ORIGIN}${path}</loc>`);
      expect(pagesSitemap).toContain(`<loc>${ORIGIN}${path}?lang=tr</loc>`);
    }
    const llmsRes = await get('/llms.txt');
    expect(llmsRes.status).toBe(200);
    expect(llmsRes.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
    expect(llmsRes.headers.get('Content-Language')).toBeNull();
    expect(llmsRes.headers.get('Vary')).toBeNull();
    const llms = await llmsRes.text();
    expect(llms).toContain('https://promptshare.cc/connect');
    expect(llms).toContain('https://promptshare.cc/compare');
    expect(llms).toContain('https://promptshare.cc/pricing.md');
    expect(llms).toContain('https://mcp.2earl.com/promptshare');

    const pricingRes = await get('/pricing.md');
    expect(pricingRes.status).toBe(200);
    expect(pricingRes.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
    expect(pricingRes.headers.get('X-Robots-Tag')).toBeNull();
    expect(pricingRes.headers.get('Content-Language')).toBeNull();
    expect(pricingRes.headers.get('Vary')).toBeNull();
    const pricing = await pricingRes.text();
    expect(pricing).toContain('Price: $0/month');
    expect(pricing).toContain('2,000 prompts');

    const indexNowRes = await get(INDEXNOW_KEY_PATH);
    expect(indexNowRes.status).toBe(200);
    expect(indexNowRes.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
    expect(indexNowRes.headers.get('X-Robots-Tag')).toBeNull();
    expect(indexNowRes.headers.get('Cross-Origin-Resource-Policy')).toBe('cross-origin');
    expect(indexNowRes.headers.get('Content-Language')).toBeNull();
    expect(indexNowRes.headers.get('Vary')).toBeNull();
    expect((await indexNowRes.text()).trim()).toBe(INDEXNOW_KEY);

    // Brand icons and social preview image must stay crawlable for Google Favicon / link previews.
    for (const path of PUBLIC_MEDIA) {
      const res = await get(path);
      expect(res.status, path).toBe(200);
      expect(res.headers.get('X-Robots-Tag'), path).toBeNull();
      expect((await head(path)).headers.get('X-Robots-Tag'), `HEAD ${path}`).toBeNull();
      expect(res.headers.get('Cross-Origin-Resource-Policy'), path).toBe('cross-origin');
      expect(res.headers.get('Content-Language'), path).toBeNull();
      expect(res.headers.get('Vary'), path).toBeNull();
      expect(res.headers.get('Cache-Control'), path).toBe('public, max-age=86400');
    }
    const homeHtml = await (await get('/')).text();
    expect(homeHtml).toContain('<link rel="icon" href="/favicon.svg" type="image/svg+xml">');
    expect(homeHtml).toContain(
      '<link rel="icon" href="/icon-192.png" type="image/png" sizes="192x192">',
    );
    expect(homeHtml).toContain('<link rel="icon" href="/favicon.ico" sizes="any">');
    expect(homeHtml).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png">');
  });

  it('gives each language of an indexed page its own address, description and preview', async () => {
    const english = await (await get('/connect')).text();
    expect(english).toContain('<link rel="canonical" href="https://promptshare.cc/connect">');
    expect(english).toContain('hreflang="tr" href="https://promptshare.cc/connect?lang=tr"');
    expect(english).toContain('<meta name="description" content="Add Prompt Share to Claude');
    expect(english).toContain(
      '<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large">',
    );
    expect(english).toContain('<meta property="og:locale:alternate" content="tr_TR">');
    expect(english).toContain('<meta name="twitter:title" content="Connect Prompt Share to Claude');
    expect(english).toContain('<link rel="preload" href="/fonts/readex-pro-latin.woff2"');
    expect(english).toContain(
      '<title>Connect Prompt Share to Claude, ChatGPT, Codex and Gemini</title>',
    );
    const connectLd =
      /<script type="application\/ld\+json">(.*?)<\/script>/s.exec(english)?.[1] ?? '';
    const connectGraph = (JSON.parse(connectLd) as { '@graph': { '@type': string }[] })['@graph'];
    expect(connectGraph.map((n) => n['@type'])).toEqual(['BreadcrumbList', 'HowTo']);

    const turkish = await (await get('/?lang=tr')).text();
    expect(turkish).toContain('<link rel="canonical" href="https://promptshare.cc/?lang=tr">');
    expect(turkish).toContain(
      '<meta name="description" content="Prompt Share: Claude, ChatGPT, Gemini ve Codex',
    );
    expect(turkish).toContain(
      '<meta property="og:description" content="Prompt Share: Claude, ChatGPT, Gemini ve Codex',
    );
    expect(turkish).toContain(
      '<meta name="twitter:description" content="Prompt Share: Claude, ChatGPT, Gemini ve Codex',
    );
    expect(turkish).toContain('<meta property="og:locale" content="tr_TR">');
    expect(turkish).toContain('<meta property="og:locale:alternate" content="en_US">');
    const data = /<script type="application\/ld\+json">(.*?)<\/script>/s.exec(turkish)?.[1] ?? '';
    const homeGraph = (
      JSON.parse(data) as {
        '@graph': {
          '@type': string;
          name?: string;
          alternateName?: string[];
          sameAs?: string[];
          offers?: { price: string };
          mainEntity?: { name: string }[];
        }[];
      }
    )['@graph'];
    expect(homeGraph.map((n) => n['@type'])).toEqual([
      'Organization',
      'WebSite',
      'WebApplication',
      'FAQPage',
    ]);
    expect(homeGraph[1]?.name).toBe('Prompt Share');
    expect(homeGraph[1]?.alternateName).toEqual(['PromptShare', 'promptshare.cc']);
    expect(homeGraph[2]?.alternateName).toEqual(['PromptShare', 'promptshare.cc']);
    expect(homeGraph[2]?.sameAs).toContain('https://github.com/2earl/promptshare-plugin');
    expect(homeGraph[2]?.offers?.price).toBe('0');
    expect(homeGraph[3]?.mainEntity?.[0]?.name).toBe('Prompt Share nedir?');
    // Pages that stay out of search results carry none of it.
    expect(await (await get('/contact')).text()).not.toContain('rel="canonical"');
  });

  it('has every sentence of the public pages', async () => {
    const missing = collectMissing();
    for (const path of [
      '/',
      '/connect',
      '/compare',
      ...ASSISTANT_GUIDES.map((g) => `/connect/${g.slug}`),
      '/api',
      '/explore',
      '/explore/skills',
      '/contact',
      '/report',
      '/changelog',
      '/feedback',
      '/release-notes',
      '/nope',
    ]) {
      await get(path, { 'Accept-Language': 'tr' });
    }
    expect([...missing]).toEqual([]);
  });
});
