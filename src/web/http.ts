import type { AdminRole } from '../staff';
import type { Locale } from './i18n';
import type { Context } from 'hono';

/** Request plumbing for the website (docs/DESIGN.md §3). Patterns from 2earl/login src/http.ts. */

export interface WebSession {
  idHash: string;
  uid: string;
  /** When login last verified the user's second factor for this sign-in, or null. */
  aal2At: number | null;
}

export type WebEnv = Env & {
  /** Optional secret: where contact messages and reports are emailed. */
  CONTACT_TO?: string;
  /** Optional secret: the Claude API key for evaluations (docs/DESIGN.md §8a). */
  ANTHROPIC_API_KEY?: string;
};

export type AppEnv = {
  Bindings: WebEnv;
  Variables: {
    session: WebSession | null;
    now: number;
    locale: Locale;
    /** 2earl's owner or an admin, who may open /admin; null for everyone else. */
    admin: AdminRole | null;
    /** Set by a page search engines may index although its path isn't in INDEXABLE (§4.5). */
    indexable: boolean;
  };
};
export type AppContext = Context<AppEnv>;

export const SESSION_COOKIE = '__Host-session';
export const SIGNIN_COOKIE = '__Host-signin';

export function setCookie(c: AppContext, name: string, value: string, maxAge: number): void {
  c.header(
    'Set-Cookie',
    `${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${String(maxAge)}`,
    { append: true },
  );
}

export function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index > 0 && part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
  }
  return undefined;
}

/**
 * Requests that change state must come from our own pages: the Origin must match, and if the
 * browser reports Sec-Fetch-Site it must say same-origin.
 */
export function isSameOrigin(c: AppContext): boolean {
  const fetchSite = c.req.header('Sec-Fetch-Site');
  if (fetchSite !== undefined && fetchSite !== 'same-origin') return false;
  return c.req.header('Origin') === c.env.SITE_ORIGIN;
}

export async function underRateLimit(c: AppContext, route: string): Promise<boolean> {
  const ip = c.req.header('CF-Connecting-IP') ?? 'unknown';
  const { success } = await c.env.FORM_RATE_LIMITER.limit({ key: `${route}:${ip}` });
  return success;
}

/** Only paths on this site, never another origin or a protocol-relative URL. */
export function safeReturnTo(value: string | undefined | null): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return null;
  }
  return value.length > 512 ? null : value;
}

/** Strict CSP: only our own script, no framing, forms post only to this origin. */
export const CSP = [
  "default-src 'none'",
  "style-src 'self'",
  // One script of the site's own (public/app.js, docs/DESIGN.md §9d), and its same-origin reads.
  "script-src 'self'",
  "connect-src 'self'",
  "img-src 'self'",
  "font-src 'self'",
  "form-action 'self' https://login.2earl.com",
  "frame-ancestors 'none'",
  "base-uri 'none'",
].join('; ');

/** The Google Tag Manager container of promptshare.cc (docs/DESIGN.md §9f). */
export const GTM_ID = 'GTM-TSFH5THR';

/**
 * The CSP of the public, indexable pages, the only ones that may load Google Tag Manager, and only
 * after the visitor allows it (public/app.js, docs/DESIGN.md §9f). The hosts are Google's list for
 * Google Analytics 4 through Tag Manager; nothing inline is allowed. Signed-in pages keep `CSP`, so
 * Google never sees a private page and an injected tag can't load a container there.
 */
export const ANALYTICS_CSP = CSP.replace(
  "script-src 'self'",
  "script-src 'self' https://*.googletagmanager.com",
)
  .replace(
    "connect-src 'self'",
    "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com",
  )
  .replace(
    "img-src 'self'",
    "img-src 'self' https://*.google-analytics.com https://*.googletagmanager.com",
  );

export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'Referrer-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Content-Security-Policy': CSP,
  // Out of search results unless the page is in INDEXABLE (docs/DESIGN.md §9c).
  'X-Robots-Tag': 'noindex, nofollow',
};

/**
 * The pages search engines may index: the two that say what Prompt Share is and how to connect.
 * Everything else (people's prompts and sessions, forms, sign-in) keeps `noindex`.
 */
export const INDEXABLE: ReadonlySet<string> = new Set([
  '/',
  '/connect',
  '/compare',
  // One guide per assistant (pages.ts ASSISTANT_GUIDES; a test keeps the two lists equal).
  '/connect/claude',
  '/connect/claude-code',
  '/connect/chatgpt',
  '/connect/codex',
  '/connect/gemini-cli',
  '/connect/gemini',
  '/connect/antigravity',
  '/connect/cursor',
  '/connect/vscode',
  '/connect/docker',
  // The API guide (DESIGN §6b).
  '/api',
  // What changed (DESIGN §9e).
  '/changelog',
]);

/** `Link` header of the public pages: the API catalog, the API's description and its docs. */
export const DISCOVERY_LINKS = [
  '</.well-known/api-catalog>; rel="api-catalog"; type="application/linkset+json"',
  '</openapi.json>; rel="service-desc"; type="application/openapi+json"',
  '</connect>; rel="service-doc"; type="text/html"',
].join(', ');

/** What the public pages may be used for; the same words as in public/robots.txt. */
export const CONTENT_SIGNAL = 'search=yes, ai-input=yes, ai-train=yes';

/** IndexNow verification key hosted at `/<key>.txt` (indexnow.org). */
export const INDEXNOW_KEY = '4aed18301b6448fd8b642794f8433471';
export const INDEXNOW_KEY_PATH = `/${INDEXNOW_KEY}.txt`;

/**
 * Files crawlers and AI agents read to discover the site. They must not say `noindex`: on a
 * sitemap Google takes that header as "stop reading this sitemap and the addresses in it".
 */
export const CRAWLER_FILES: ReadonlySet<string> = new Set([
  '/sitemap.xml',
  '/sitemap-pages.xml',
  '/sitemap-content.xml',
  '/robots.txt',
  '/llms.txt',
  '/pricing.md',
  INDEXNOW_KEY_PATH,
]);

/**
 * Brand icons and link-preview images. Search engines (Google Favicon, Googlebot-Image) and social
 * link previews obey `X-Robots-Tag: noindex`, so these must stay crawlable, cross-origin readable,
 * and free of language `Vary` headers.
 */
export const PUBLIC_MEDIA: ReadonlySet<string> = new Set([
  '/favicon.svg',
  '/favicon.ico',
  '/icon-192.png',
  '/apple-touch-icon.png',
  '/og.png',
]);
