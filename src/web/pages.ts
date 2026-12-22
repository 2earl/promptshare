import type { AccountOverview } from '../account';
import { SESSION_LIMITS } from '../sessions';
import {
  PROMPT_LIMITS,
  type Prompt,
  type PromptSummary,
  type PromptVariable,
  type PromptVersion,
} from '../prompts';
import { SHARE_LIMITS, type Share } from '../shares';
import { SKILL_LIMITS, type Skill, type SkillSummary, type SkillVersion } from '../skills';
import type { Audience, Visibility } from '../visibility';
import { API_BASE, ENDPOINTS } from '../api/routes';
import { API_SCOPES, SCOPE_TEXT, TOKEN_LIMITS, type ApiToken } from '../api/tokens';
import { diffLines } from '../sessions';
import {
  ENTRY_KINDS,
  type Entry,
  type EntryKind,
  type Invitation,
  type Member,
  type SessionSummary,
} from '../sessions';
import { SENSITIVE_CONSENT_TEXT, type ConsentDecision } from '../consent';
import { ACTIONS, type Decision } from '../moderation';
import { CATEGORIES, MESSAGE_LIMITS, type Errors } from './messages';
import { currentAdmin, currentLocale, languageSwitcher, translate } from './i18n';
import { GTM_ID } from './http';

/**
 * Server-rendered pages for promptshare.cc. Every dynamic value goes through `esc`. No scripts
 * at all (CSP in http.ts); forms post to this origin.
 */

export function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const MARK =
  '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">' +
  '<path fill="#F15A24" d="M0 0 50 50V100L0 50Z"/>' +
  '<path fill="#F7931E" d="M100 0 50 50V100L100 50Z"/>' +
  '<path fill="#ED1C24" d="M0 50 50 100H15A15 15 0 0 1 0 85Z"/>' +
  '<path fill="#FBB03B" d="M100 50V85A15 15 0 0 1 85 100H50Z"/>' +
  // Prompt Share's one shape on the 2earl mark (2earl theme): a prompt bubble.
  '<path fill="#1C1B1F" d="M30 42H70A8 8 0 0 1 78 50V72A8 8 0 0 1 70 80H41.04L28.94 87.6 32.08 80H30A8 8 0 0 1 22 72V50A8 8 0 0 1 30 42Z"/>' +
  '<path fill="none" stroke="#FFF" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="M34.62 53.4 42.22 61 34.62 68.6M50 68.6H64.56"/>' +
  '</svg>';

export interface Viewer {
  signedIn: boolean;
}

const date = (iso: string) => iso.slice(0, 16).replace('T', ' ') + ' UTC';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * A time as people say it ("5 minutes ago", "yesterday", "3 Nov"), with the exact UTC time on
 * hover and for assistive technology in `datetime`. Relative to when the page is rendered.
 */
export function timeTag(iso: string, now = Date.now()): string {
  const at = Date.parse(iso);
  if (Number.isNaN(at)) return esc(iso);
  const seconds = Math.round((now - at) / 1000);
  const minutes = Math.round(seconds / 60);
  const hours = Math.round(seconds / 3600);
  const day = new Date(at);
  const today = new Date(now);
  const sameYear = day.getUTCFullYear() === today.getUTCFullYear();
  const startOfToday = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  let text: string;
  if (seconds < -60)
    text = `${String(day.getUTCDate())} ${MONTHS[day.getUTCMonth()] ?? ''} ${String(day.getUTCFullYear())}`;
  else if (seconds < 60) text = 'just now';
  else if (minutes < 60) text = `${String(minutes)} ${minutes === 1 ? 'minute' : 'minutes'} ago`;
  else if (at >= startOfToday) text = `${String(hours)} ${hours === 1 ? 'hour' : 'hours'} ago`;
  else if (at >= startOfToday - 86_400_000) text = 'yesterday';
  else
    text = `${String(day.getUTCDate())} ${MONTHS[day.getUTCMonth()] ?? ''}${sameYear ? '' : ` ${String(day.getUTCFullYear())}`}`;
  return `<time datetime="${esc(iso)}" title="${esc(date(iso))}">${text}</time>`;
}

const SITE = 'https://promptshare.cc';

/** A page search engines may index (docs/DESIGN.md §9c): its path and its description. */
export interface Seo {
  /** The page's path: the public pages, or a prompt or skill public on the web (§4.5). */
  path: string;
  description: string;
  /** Extra schema.org nodes for this page (a published prompt or skill, a guide). */
  data?: Record<string, unknown>[];
  /**
   * Whether the page's main content is translated into every locale (default true).
   * User-authored prompts and skills stay in their author's language, so they canonicalize to
   * one URL without hreflang alternates.
   */
  localized?: boolean;
}

const OG_IMAGE_ALT =
  'Prompt Share — reusable prompts, skills and shared sessions for AI assistants';

/** The page title: the brand added unless the title already names it. */
export const fullTitle = (title: string) =>
  title.includes('Prompt Share') ? title : `${title} · Prompt Share`;

/** Questions on the start page; rendered as visible HTML and mirrored in FAQPage JSON-LD. */
const HOME_FAQ: readonly {
  question: string;
  answer: string;
  link?: { href: string; label: string };
}[] = [
  {
    question: 'What is Prompt Share?',
    answer:
      'Prompt Share is a free Model Context Protocol (MCP) server by 2earl that keeps your reusable prompts (with {{variables}} and version history), your agent skills and encrypted shared conversation sessions, so you can use them in any AI assistant without a browser extension.',
  },
  {
    question: 'What is a skill?',
    answer:
      'A skill is a SKILL.md file: a name, a description of when to use it, and instructions an agent follows. Save your skills in Prompt Share, share them with people or publish them, and install them in Claude Code or any agent that reads SKILL.md.',
    link: { href: '/explore/skills', label: 'Public skills' },
  },
  {
    question: 'Which AI assistants work with Prompt Share?',
    answer:
      'Prompt Share works with Claude, Claude Code, ChatGPT, Codex, Gemini, Gemini CLI, Antigravity, Cursor, VS Code, Docker MCP Toolkit, and any assistant or editor that supports remote MCP servers over Streamable HTTP.',
    link: { href: '/connect#assistants', label: 'Setup steps for each assistant' },
  },
  {
    question: 'How do I move a conversation from Claude to ChatGPT or Gemini?',
    answer:
      'Ask your current assistant to create a shared session and save a brief of where the conversation stands, along with key decisions and open tasks. Then open ChatGPT, Gemini, or another MCP client and ask it to load that session.',
    link: { href: '/connect#examples', label: 'See examples' },
  },
  {
    question: 'How is Prompt Share different from a browser extension?',
    answer:
      'Prompt Share is a remote MCP server, not a browser extension. It works in web apps, desktop apps, terminals and editors without injecting code into browser tabs, and it never reads your chat history or page content.',
    link: { href: '/compare', label: 'Compare Prompt Share with other tools' },
  },
  {
    question: 'How do I share prompts or sessions with my team?',
    answer:
      'Share any private prompt or skill by email with up to 20 2earl accounts, or create an invitation link for a shared session on promptshare.cc. Publishing and inviting happen only on the website, never through an assistant.',
  },
  {
    question: 'Does Prompt Share read my chat history?',
    answer:
      'No. Prompt Share never reads your chat history and builds no profile of you. It stores only the prompts and session notes that you or your assistant explicitly save, encrypted and hosted in the EU.',
    link: { href: '/connect#stored', label: 'What is stored' },
  },
  {
    question: 'Is Prompt Share free?',
    answer:
      'Yes. Prompt Share is free with a 2earl account, including up to 2,000 prompts, 500 skills and 50 shared sessions with up to 20 members per session.',
    link: { href: '/connect#limits', label: 'All limits' },
  },
];

/**
 * Structured data (schema.org) for the two indexed pages, in the active language. A data block is
 * not a script that runs: the CSP still allows no inline scripts at all.
 */
function structuredData(path: '/' | '/connect', description: string): string {
  const locale = currentLocale();
  const t = (text: string) => translate(text, locale);
  const url = `${SITE}${path}${locale === 'en' ? '' : `?lang=${locale}`}`;
  const org = {
    '@type': 'Organization',
    '@id': 'https://2earl.com/#organization',
    name: '2earl',
    url: 'https://2earl.com/',
    logo: `${SITE}/icon-192.png`,
    sameAs: [
      'https://github.com/2earl',
      'https://github.com/2earl/promptshare',
      'https://github.com/2earl/promptshare-plugin',
    ],
  };

  const graph: Record<string, unknown>[] =
    path === '/'
      ? [
          org,
          {
            '@type': 'WebSite',
            '@id': `${SITE}/#website`,
            url: `${SITE}/`,
            name: 'Prompt Share',
            alternateName: ['PromptShare', 'promptshare.cc'],
            description: t(description),
            inLanguage: ['en', 'tr'],
            publisher: { '@id': 'https://2earl.com/#organization' },
            potentialAction: {
              '@type': 'SearchAction',
              target: `${SITE}/explore?q={search_term_string}`,
              'query-input': 'required name=search_term_string',
            },
          },
          {
            '@type': 'WebApplication',
            '@id': `${SITE}/#app`,
            name: 'Prompt Share',
            alternateName: ['PromptShare', 'promptshare.cc'],
            url: `${SITE}/`,
            image: `${SITE}/og.png`,
            applicationCategory: 'ProductivityApplication',
            operatingSystem: 'Any',
            inLanguage: ['en', 'tr'],
            softwareHelp: { '@type': 'WebPage', url: `${SITE}/connect` },
            sameAs: [
              'https://github.com/2earl/promptshare',
              'https://github.com/2earl/promptshare-plugin',
              'https://glama.ai/mcp/connectors/com.2earl.mcp/prompt-share',
              'https://lobehub.com/mcp/2earl-promptshare',
              'https://registry.modelcontextprotocol.io/v0/servers/io.github.2earl%2Fpromptshare',
            ],
            offers: {
              '@type': 'Offer',
              price: '0',
              priceCurrency: 'USD',
              availability: 'https://schema.org/InStock',
            },
            publisher: { '@id': 'https://2earl.com/#organization' },
            description: t(
              'Save the prompts and skills you reuse and the state of your conversations, and use them from Claude, ChatGPT, Gemini, Codex or any MCP client.',
            ),
          },
          {
            '@type': 'FAQPage',
            '@id': `${SITE}/#faq`,
            inLanguage: locale,
            mainEntity: HOME_FAQ.map((item) => ({
              '@type': 'Question',
              name: t(item.question),
              acceptedAnswer: { '@type': 'Answer', text: t(item.answer) },
            })),
          },
        ]
      : [
          {
            '@type': 'BreadcrumbList',
            '@id': `${SITE}/connect#breadcrumb`,
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Prompt Share', item: `${SITE}/` },
              { '@type': 'ListItem', position: 2, name: t('How to connect'), item: url },
            ],
          },
          {
            '@type': 'HowTo',
            '@id': `${SITE}/connect#howto`,
            name: t('How to connect'),
            description: t(description),
            inLanguage: locale,
            step: [
              {
                '@type': 'HowToStep',
                position: 1,
                name: t('Add the address'),
                text: t(
                  'In your assistant, add a custom connector (or "MCP server") with the address above. Where to find it in each assistant is below.',
                ),
              },
              {
                '@type': 'HowToStep',
                position: 2,
                name: t('Sign in with 2earl'),
                text: t(
                  'Your assistant opens login.2earl.com. Sign in with Google and tick what it may do. You can change this later by connecting again.',
                ),
              },
              {
                '@type': 'HowToStep',
                position: 3,
                name: t('Ask for what you need'),
                text: t('See the examples below.'),
              },
            ],
          },
        ];

  return `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  }).replace(/</g, '\\u003c')}</script>\n`;
}

/**
 * What a search engine and a link preview read: the description, the page's one address per
 * language (Turkish is `?lang=tr`), and the preview card. Only on pages listed in INDEXABLE.
 */
function seoHead(title: string, seo: Seo): string {
  const localized = seo.localized !== false;
  const address = (locale: string) =>
    `${SITE}${seo.path}${localized && locale !== 'en' ? `?lang=${locale}` : ''}`;
  const locale = currentLocale();
  const full = esc(fullTitle(title));
  const alternates = localized
    ? `<link rel="alternate" hreflang="en" href="${address('en')}">
<link rel="alternate" hreflang="tr" href="${address('tr')}">
<link rel="alternate" hreflang="x-default" href="${address('en')}">
`
    : '';
  return `<meta name="description" content="${esc(seo.description)}">
<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large">
<link rel="canonical" href="${address(locale)}">
${alternates}<meta property="og:site_name" content="Prompt Share">
<meta property="og:type" content="website">
<meta property="og:title" content="${full}">
<meta property="og:description" content="${esc(seo.description)}">
<meta property="og:url" content="${address(locale)}">
<meta property="og:locale" content="${locale === 'tr' ? 'tr_TR' : 'en_US'}">
${localized ? `<meta property="og:locale:alternate" content="${locale === 'tr' ? 'en_US' : 'tr_TR'}">\n` : ''}<meta property="og:image" content="${SITE}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${OG_IMAGE_ALT}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${full}">
<meta name="twitter:description" content="${esc(seo.description)}">
<meta name="twitter:image" content="${SITE}/og.png">
<meta name="twitter:image:alt" content="${OG_IMAGE_ALT}">
${seo.path === '/' || seo.path === '/connect' ? structuredData(seo.path, seo.description) : ''}${seo.data ? dataBlock(seo.data) : ''}`;
}

/** schema.org nodes as one data block (not a script that runs; the CSP is unchanged). */
function dataBlock(graph: Record<string, unknown>[]): string {
  return `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  }).replace(/</g, '\\u003c')}</script>\n`;
}

/** Where a page sits, for search results: Prompt Share, then each level down to the page. */
export function breadcrumb(
  path: string,
  levels: [string, string][],
  localized = true,
): Record<string, unknown> {
  const locale = currentLocale();
  const suffix = localized && locale !== 'en' ? `?lang=${locale}` : '';
  return {
    '@type': 'BreadcrumbList',
    '@id': `${SITE}${path}#breadcrumb`,
    itemListElement: [['Prompt Share', '/'] as [string, string], ...levels].map(
      ([name, href], i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: localized ? translate(name, locale) : name,
        item: `${SITE}${href}${localized ? suffix : ''}`,
      }),
    ),
  };
}

/**
 * Directories that list Prompt Share, on the start page only. SaaSCity checks the page for this
 * exact markup, so it is never translated or changed. The CSP blocks the image's address, so no
 * visitor's IP address reaches SaaSCity; app.css draws our own copy in its place.
 * awesome-remote-mcp-servers lists a server only while its website links to its Glama connector.
 * Glama offers no badge of its own for connectors, so ours (public/badges/glama.svg) uses the same
 * frame, size and type as the SaaSCity copy, and is served from promptshare.cc like it. LobeHub's
 * badge (public/badges/lobehub.svg) is ours in the same way, and links to our marketplace listing.
 */
const DIRECTORY_BADGES = `<p class="foot-badges" translate="no">
<a href="https://saascity.io" target="_blank" rel="noopener">
  <img src="https://saascity.io/badges/featured-dark.svg" alt="Featured on SaaSCity" width="150" height="54" />
</a>
<a href="https://glama.ai/mcp/connectors/com.2earl.mcp/prompt-share" target="_blank" rel="noopener">
  <img src="/badges/glama.svg" alt="Prompt Share on Glama" width="150" height="54" />
</a>
<a href="https://lobehub.com/mcp/2earl-promptshare" target="_blank" rel="noopener">
  <img src="/badges/lobehub.svg" alt="Prompt Share on LobeHub" width="150" height="54" />
</a>
</p>
`;

/** Only for 2earl's owner and admins: the way to /admin, with how much waits there. */
function adminLink(current: string): string {
  const admin = currentAdmin();
  if (!admin) return '';
  const waiting = admin.waiting
    ? ` <span class="count" aria-label="${String(admin.waiting)} waiting">${admin.waiting > 99 ? '99+' : String(admin.waiting)}</span>`
    : '';
  return `<a class="nav-admin" href="/admin" translate="no"${current === '/admin' ? ' aria-current="page"' : ''}>Admin${waiting}</a>`;
}

export function layout(
  title: string,
  main: string,
  viewer: Viewer,
  current = '',
  seo: Seo | null = null,
): string {
  const nav = (href: string, label: string) =>
    `<a href="${href}"${current === href ? ' aria-current="page"' : ''}>${label}</a>`;
  // The main links, then the account on its own: on a phone the account sits beside the brand,
  // so the main links fit one row instead of scrolling the last one out of sight.
  const links = viewer.signedIn
    ? `${nav('/prompts', 'Prompts')}${nav('/skills', 'Skills')}${nav('/sessions', 'Sessions')}${nav('/explore', 'Explore')}${nav('/connect', 'Connect')}${adminLink(current)}`
    : `${nav('/explore', 'Explore')}${nav('/connect', 'Connect')}`;
  const side = viewer.signedIn
    ? `<a class="nav-account" href="/account"${current === '/account' ? ' aria-current="page"' : ''}>Account</a>`
    : '<a class="button button-quiet button-small" href="/signin">Sign in</a>';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#f7f7f8" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#141315" media="(prefers-color-scheme: dark)">
<title>${esc(fullTitle(title))}</title>
${seo ? seoHead(title, seo) : ''}<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/icon-192.png" type="image/png" sizes="192x192">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/readex-pro-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/app.css?v=20">
<script type="module" src="/app.js?v=6"></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
<div class="top">
<a class="brand" href="/">${MARK}<span>Prompt Share</span></a>
<nav class="nav-main" aria-label="Main">${links}</nav>
<div class="nav-side">${side}</div>
</div>
</header>
<main id="main">
${main}
</main>
<footer class="site-footer">
<div class="foot">
<div class="foot-row">
<nav aria-label="About">
<a href="/connect">How to connect</a>
<a href="/compare">Compare</a>
<a href="/api">API</a>
<a href="/changelog">Changelog</a>
<a href="/feedback">Feedback</a>
<a href="/contact">Contact</a>
<a href="/report">Report content</a>
<a href="https://2earl.com/privacy">Privacy</a>
<a href="https://2earl.com/terms">Terms</a>
<a href="https://2earl.com/imprint">Imprint</a>
${seo ? '<button type="button" class="link-button" data-analytics-settings hidden>Cookie settings</button>' : ''}
</nav>
<div class="foot-controls">
<div class="theme-switch" role="group" aria-label="Theme" data-theme-switch hidden>
<button type="button" data-theme-value="auto" aria-pressed="true">Auto</button>
<button type="button" data-theme-value="light" aria-pressed="false">Light</button>
<button type="button" data-theme-value="dark" aria-pressed="false">Dark</button>
</div>
${languageSwitcher()}
</div>
</div>
${seo?.path === '/' ? DIRECTORY_BADGES : ''}<p class="foot-meta">A 2earl service. Sign-in by <a href="https://login.2earl.com">login.2earl.com</a>.</p>
</div>
</footer>
${seo ? analyticsConsent() : ''}</body>
</html>`;
}

/**
 * Asks once whether the public pages may load Google Tag Manager (docs/DESIGN.md §9f). Hidden
 * until public/app.js shows it; without the script nothing loads and nothing is asked.
 */
function analyticsConsent(): string {
  return `<section class="consent" aria-label="Analytics" data-analytics="${GTM_ID}" hidden>
<p>May Prompt Share count visits to its public pages with Google Analytics? It sets cookies and sends your visit to Google. Nothing is loaded unless you allow it. <a href="https://2earl.com/privacy">Privacy policy</a></p>
<div class="consent-actions">
<button type="button" class="button button-small" data-analytics-choice="granted">Allow</button>
<button type="button" class="button button-quiet button-small" data-analytics-choice="denied">Decline</button>
</div>
</section>
`;
}

function errorText(errors: Errors, field: string): string {
  const message = errors[field];
  return message ? `<p class="field-error" id="${field}-error">${esc(message)}</p>` : '';
}

const invalid = (errors: Errors, field: string) =>
  errors[field] ? ` aria-invalid="true" aria-describedby="${field}-error"` : '';

/**
 * Text someone will paste elsewhere (the address, a command, an invitation link), with a Copy
 * button. The button is hidden until public/app.js finds it can copy; without the script the text
 * is still there to select (`user-select: all`).
 */
export function copyRow(text: string): string {
  return `<p class="copy-row" data-copy-box><code data-copy-text>${esc(text)}</code><button class="button button-quiet button-small" type="button" data-copy aria-live="polite" hidden>Copy</button><output data-copy-done hidden>Copied</output></p>`;
}

/** Highlight {{variables}} in an escaped prompt body without altering its plain text. */
function highlightVars(text: string): string {
  return esc(text).replace(/\{\{([^{}\r\n=]+)(?:=([^{}\r\n]*))?\}\}/g, (match, name, def) => {
    const cleanName = String(name).trim();
    const cleanDef = def === undefined ? '' : String(def).trim();
    return `<mark class="var" data-var-token="${match}" data-var-name="${cleanName}" data-var-default="${cleanDef}">${match}</mark>`;
  });
}

/** Render inline `code` spans inside a short plain-text description (escaped first). */
function inlineCode(text: string): string {
  return esc(text).replace(/`([^`]+)`/g, '<code>$1</code>');
}

/** A prompt or skill body with a header bar and a one-click Copy button (hidden without JS). */
function codePanel(label: string, body: string, highlightVariables = false): string {
  const rendered = highlightVariables ? highlightVars(body) : esc(body);
  return `<div class="code-panel" data-copy-box><div class="code-panel-head"><span class="code-panel-label">${label}</span><button class="button button-quiet button-small" type="button" data-copy aria-live="polite" hidden>Copy</button><output data-copy-done hidden>Copied</output></div><pre class="prompt-body" data-copy-text>${rendered}</pre></div>`;
}

/** A slip of paper holding something to copy: Prompt Share's one signature element. */
function slip(label: string, text: string): string {
  return `<div class="slip-wrap"><div class="slip">
<p class="slip-label">${label}</p>
${copyRow(text)}
</div></div>`;
}

/** The address assistants connect to. */
function addressSlip(address: string): string {
  return slip('Add this address to your assistant', address);
}

/**
 * What the product does, drawn with its own parts: one saved prompt with its blanks, asked for by
 * name in two assistants. The same words as the lede, so it is hidden from assistive technology.
 */
const PROMPT_DEMO = `<figure class="demo" aria-hidden="true">
<p class="demo-cap">Saved once</p>
<div class="demo-card">
<p class="demo-head"><span class="demo-title">Code review</span><span class="tag">Private</span></p>
<p class="demo-body">Review this diff as a senior engineer. Look at <code>{{focus}}</code> first, and answer in <code>{{language}}</code>.</p>
</div>
<p class="demo-cap">Asked for by name, in any assistant</p>
<ul class="demo-asks">
<li><p class="demo-who">You, in Claude</p><p>Use my Code review prompt. Focus on security.</p></li>
<li><p class="demo-who">You, next week, in ChatGPT</p><p>Code review this one too, in Turkish.</p></li>
</ul>
</figure>`;

const CARD_ICONS = {
  prompts:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 3V6Z"/><path fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" d="m9 9 2 2-2 2m4 0h3"/></svg>',
  skills:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" d="M14 2v6h6M9 13h6M9 17h4"/></svg>',
  sessions:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4" fill="none" stroke="currentColor" stroke-width="1.75"/><path fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  data: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" d="M12 2 4 5v6c0 5.25 3.4 10.15 8 11 4.6-.85 8-5.75 8-11V5l-8-3Z"/><path fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" d="m9 12 2 2 4-4"/></svg>',
} as const;

export function home(address: string, viewer: Viewer): string {
  return layout(
    'Prompt Share: share AI prompts, skills and sessions via MCP',
    `<section class="hero">
<div>
<h1>Prompt Share: write a prompt once.<br>Use it in every assistant.</h1>
<p class="lede">Prompt Share keeps your prompts, your skills and the state of your conversations, so you can pick them up in Claude, ChatGPT, Gemini, Codex or any MCP client, in a new chat, or with people you invite. No browser extension: it is an MCP server your assistant connects to.</p>
<p class="actions">${viewer.signedIn ? '<a class="button" href="/prompts">Open your prompts</a><a class="text-link" href="/sessions">Shared sessions</a>' : '<a class="button" href="/connect">Connect your assistant</a><a class="text-link" href="/signin">Sign in with 2earl</a>'}</p>
</div>
${PROMPT_DEMO}
</section>
<section class="clients-strip" aria-label="In each assistant">
<ul class="client-pills">${ASSISTANT_GUIDES.map((g) => `<li><a href="/connect/${g.slug}">${g.name}</a></li>`).join('')}</ul>
</section>
<section class="home-section" aria-labelledby="start-title">
<h2 id="start-title">Start in three steps</h2>
${slip('Prompt Share’s address', address)}
<ol class="steps steps-grid">
<li><h3>Add Prompt Share to your assistant</h3><p>Paste this address where your assistant adds a connector or MCP server.</p><p><a class="card-link" href="/connect">How to connect</a></p></li>
<li><h3>Sign in with 2earl</h3><p>Your assistant opens the sign-in page. You choose what it may do: read your prompts, change them, use your sessions.</p></li>
<li><h3>Ask for what you need</h3><p>“Save this as a prompt called Code review.” Later, in any assistant: “Use my Code review prompt on this diff.”</p></li>
</ol>
</section>
<section class="cards" aria-label="What you can do">
<article><div class="card-icon">${CARD_ICONS.prompts}</div><h2>Prompts</h2><p>Save the prompts you reuse, with <code>{{blanks}}</code> to fill in each time. Pick them from your assistant’s prompt menu, or just ask for one. Every change keeps the earlier version. Private unless you publish.</p><p class="card-foot"><a class="card-link" href="/explore">Public prompts</a></p></article>
<article><div class="card-icon">${CARD_ICONS.skills}</div><h2>Skills</h2><p>Keep the skills you write for agents: a name, when to use it, and instructions. Install one in Claude Code or any agent that reads SKILL.md, or ask your assistant to follow it.</p><p class="card-foot"><a class="card-link" href="/explore/skills">Public skills</a></p></article>
<article><div class="card-icon">${CARD_ICONS.sessions}</div><h2>Shared sessions</h2><p>Save where a conversation stands: a brief, decisions, tasks. Pick it up in another chat or another assistant with “Resume a shared session”, or with people you invite.</p><p class="card-foot"><a class="card-link" href="/connect">How to connect</a></p></article>
<article><div class="card-icon">${CARD_ICONS.data}</div><h2>Your data</h2><p>Session text is encrypted. Nothing is saved unless you or your assistant save it. Download or delete everything from your 2earl account.</p><p class="card-foot"><a class="card-link" href="/compare">Compare</a></p></article>
</section>
<section class="home-section" aria-labelledby="faq-title">
<h2 id="faq-title">Frequently asked questions</h2>
<div class="accordion">
${HOME_FAQ.map(
  (item, i) =>
    `<details name="faq"${i === 0 ? ' open' : ''}><summary>${esc(item.question)}</summary><div class="acc-body"><p>${esc(item.answer)}</p>${item.link ? `<p><a href="${item.link.href}">${esc(item.link.label)}</a></p>` : ''}</div></details>`,
).join('\n')}
</div>
</section>`,
    viewer,
    '',
    {
      path: '/',
      description:
        'Prompt Share is a free MCP prompt library to save, organize and share AI prompts, SKILL.md skills and sessions across Claude, ChatGPT, Gemini and Codex.',
    },
  );
}

/**
 * How to add Prompt Share to one assistant: on /connect (one fold each) and on its own page,
 * /connect/<slug>, for people who search for that assistant. Facts only from tested setups.
 */
interface AssistantGuide {
  slug: string;
  name: string;
  /** Short, assistant-specific summary of how Prompt Share integrates with this client. */
  surface: string;
  /** The steps, as HTML; the address and commands in copy rows. */
  steps: (address: string) => string;
  /** Assistant-specific practical note (prompt menu, SKILL.md, OAuth, etc.). */
  note: string;
  /** Plain-text steps for HowTo JSON-LD structured data. */
  howToSteps: (address: string) => [string, string][];
}

export const ASSISTANT_GUIDES: readonly AssistantGuide[] = [
  {
    slug: 'claude',
    name: 'Claude',
    surface:
      'Connect Prompt Share to Claude on the web (claude.ai) or in the Claude desktop app as a custom MCP connector over Streamable HTTP.',
    steps: () =>
      `<p>On claude.ai or in the Claude app: Settings → Connectors → Add custom connector, then paste the address.</p>`,
    note: 'Claude shows your 50 newest prompts and “Resume a shared session” directly in the prompt menu, and asks before running tools that change your data.',
    howToSteps: (address) => [
      [
        'Open Connectors in Claude',
        `On claude.ai or in the Claude desktop app, open Settings, go to Connectors, choose Add custom connector, and paste ${address}.`,
      ],
      [
        'Sign in with 2earl',
        'Approve the OAuth sign-in on login.2earl.com and choose which permissions Claude may use.',
      ],
      [
        'Use your prompts and sessions',
        'Pick a saved prompt from Claude’s prompt menu or ask Claude to save a prompt, skill, or shared session.',
      ],
    ],
  },
  {
    slug: 'claude-code',
    name: 'Claude Code',
    surface:
      'Add Prompt Share to Claude Code in your terminal so your coding agent can read prompts, install SKILL.md files, and resume shared sessions.',
    steps: (address) =>
      `<p>In a terminal, run:</p>${copyRow(`claude mcp add --transport http promptshare ${address}`)}`,
    note: 'You can also install Prompt Share’s self-hosted plugin marketplace, or ask Claude Code to fetch any saved skill and write it to ~/.claude/skills/.',
    howToSteps: (address) => [
      [
        'Register the MCP server',
        `Run claude mcp add --transport http promptshare ${address} in your terminal.`,
      ],
      [
        'Authenticate with 2earl',
        'Run /mcp in Claude Code to open login.2earl.com, sign in, and grant read, write, or session permissions.',
      ],
      [
        'Install skills and run prompts',
        'Ask Claude Code to search your prompts, install a SKILL.md skill, or load a shared session.',
      ],
    ],
  },
  {
    slug: 'chatgpt',
    name: 'ChatGPT',
    surface:
      'Connect Prompt Share to ChatGPT as a remote OAuth MCP app so you can reuse prompts and continue sessions started in Claude, Gemini, or Codex.',
    steps: () =>
      `<p>Turn on developer mode in the settings, create an app with the address, and choose OAuth.</p>`,
    note: 'ChatGPT uses dynamic client registration (OAuth 2.1 with PKCE) against login.2earl.com with no client secret required.',
    howToSteps: (address) => [
      [
        'Enable developer mode and create an app',
        `In ChatGPT settings, turn on developer mode, create a custom app with ${address}, and choose OAuth.`,
      ],
      [
        'Sign in with 2earl',
        'Complete OAuth sign-in on login.2earl.com and tick the permissions you want ChatGPT to have.',
      ],
      [
        'Call Prompt Share in chat',
        'Ask ChatGPT to find a saved prompt, fill in its variables, or load a shared session.',
      ],
    ],
  },
  {
    slug: 'codex',
    name: 'Codex',
    surface:
      'Connect Prompt Share to OpenAI Codex from the command line to share reusable prompts, coding skills, and session briefs across terminal and web assistants.',
    steps: (address) =>
      `<p>Add it:</p>${copyRow(`codex mcp add promptshare --url ${address}`)}<p>Then sign in:</p>${copyRow('codex mcp login promptshare')}`,
    note: 'After running codex mcp login promptshare, Codex refreshes your OAuth token automatically and exposes all 33 Prompt Share tools.',
    howToSteps: (address) => [
      ['Add the MCP server', `Run codex mcp add promptshare --url ${address} in your terminal.`],
      [
        'Sign in with OAuth',
        'Run codex mcp login promptshare and approve permissions on login.2earl.com.',
      ],
      [
        'Use prompts and sessions in Codex',
        'Ask Codex to load a prompt, save a SKILL.md skill, or update a shared session brief.',
      ],
    ],
  },
  {
    slug: 'gemini-cli',
    name: 'Gemini CLI',
    surface:
      'Install Prompt Share in Gemini CLI either as a one-command extension or as a standard Streamable HTTP MCP server.',
    steps: (address) =>
      `<p>Install the extension:</p>${copyRow('gemini extensions install https://github.com/2earl/promptshare-plugin')}<p>Or add the address yourself:</p>${copyRow(`gemini mcp add --transport http promptshare ${address}`)}`,
    note: 'The Gemini CLI extension configures the remote MCP endpoint automatically and stays up to date with new Prompt Share releases.',
    howToSteps: (address) => [
      [
        'Install the extension or add the URL',
        `Run gemini extensions install https://github.com/2earl/promptshare-plugin or gemini mcp add --transport http promptshare ${address}.`,
      ],
      [
        'Sign in with 2earl',
        'Approve the OAuth flow on login.2earl.com when Gemini CLI connects to Prompt Share.',
      ],
      [
        'Reuse prompts and sessions',
        'Ask Gemini CLI to find a prompt, copy a public skill, or resume a shared session.',
      ],
    ],
  },
  {
    slug: 'gemini',
    name: 'Gemini',
    surface:
      'Add Prompt Share as a custom connected app in the Gemini web app to access your prompts, skills, and shared conversation sessions.',
    steps: () =>
      `<p>On gemini.google.com: Settings → Connected Apps → Add a custom app, then paste the address.</p>`,
    note: 'Mention “Prompt Share” in your message when you want Gemini to call your prompt library or load a shared session.',
    howToSteps: (address) => [
      [
        'Add a custom app in Gemini',
        `On gemini.google.com, open Settings, choose Connected Apps, select Add a custom app, and paste ${address}.`,
      ],
      [
        'Sign in with 2earl',
        'Approve the OAuth permissions on login.2earl.com to connect your 2earl account.',
      ],
      [
        'Ask Gemini to use Prompt Share',
        'Ask “Prompt Share, find my code review prompt” or “Prompt Share, load my session”.',
      ],
    ],
  },
  {
    slug: 'antigravity',
    name: 'Antigravity',
    surface:
      'Configure Prompt Share in Antigravity via mcp_config.json or the Antigravity plugin CLI to share prompts, skills, and session state across agents.',
    steps: (address) =>
      `<p>Add this under <code>mcpServers</code> in <code>mcp_config.json</code>, then choose Authenticate next to it:</p>${copyRow(`"promptshare": { "serverUrl": "${address}" }`)}`,
    note: 'You can also install the full Antigravity plugin with agy plugin install https://github.com/2earl/promptshare-plugin.',
    howToSteps: (address) => [
      [
        'Add Prompt Share to mcp_config.json',
        `Add "promptshare": { "serverUrl": "${address}" } under mcpServers in mcp_config.json.`,
      ],
      [
        'Authenticate with 2earl',
        'Click Authenticate next to promptshare and approve the scopes on login.2earl.com.',
      ],
      [
        'Use prompts, skills and sessions',
        'Ask Antigravity to retrieve a prompt, save a skill, or resume a shared session.',
      ],
    ],
  },
  {
    slug: 'cursor',
    name: 'Cursor',
    surface:
      'Add Prompt Share to Cursor as a remote Streamable HTTP MCP server so your coding agent shares the same prompts, skills, and session briefs as Claude or ChatGPT.',
    steps: (address) =>
      `<p>Add this under <code>mcpServers</code> in <code>.cursor/mcp.json</code> (or <code>~/.cursor/mcp.json</code> for every project), then sign in when Cursor prompts you:</p>${copyRow(`"promptshare": { "url": "${address}" }`)}`,
    note: 'Cursor supports remote MCP servers with OAuth 2.1 out of the box, or you can route it through Docker MCP Toolkit.',
    howToSteps: (address) => [
      [
        'Add Prompt Share to mcp.json',
        `Add "promptshare": { "url": "${address}" } under mcpServers in .cursor/mcp.json or ~/.cursor/mcp.json.`,
      ],
      [
        'Sign in with 2earl',
        'Open Cursor’s MCP settings, trigger OAuth sign-in on login.2earl.com, and select the permissions you want.',
      ],
      [
        'Use your library in Cursor',
        'Ask Cursor’s agent to search your prompts, follow a saved skill, or load a shared session.',
      ],
    ],
  },
  {
    slug: 'vscode',
    name: 'VS Code',
    surface:
      'Connect Prompt Share to VS Code and GitHub Copilot Chat using a workspace or user mcp.json file over Streamable HTTP.',
    steps: (address) =>
      `<p>Add this under <code>servers</code> in <code>.vscode/mcp.json</code> (or your user <code>mcp.json</code>), then start the server and sign in:</p>${copyRow(`"promptshare": { "type": "http", "url": "${address}" }`)}`,
    note: 'VS Code’s built-in MCP support handles OAuth 2.1 discovery automatically and exposes Prompt Share’s tools and prompts inside Copilot Chat.',
    howToSteps: (address) => [
      [
        'Add Prompt Share to .vscode/mcp.json',
        `Add "promptshare": { "type": "http", "url": "${address}" } under servers in .vscode/mcp.json.`,
      ],
      [
        'Start the server and sign in',
        'Click Start above the server entry in VS Code and approve OAuth access on login.2earl.com.',
      ],
      [
        'Use Prompt Share in Copilot Chat',
        'Switch Copilot Chat to Agent mode and ask it to find a prompt, read a skill, or load a shared session.',
      ],
    ],
  },
  {
    // Docker signs in only to servers in a catalog, so the catalog comes first (docs/DIRECTORIES.md).
    slug: 'docker',
    name: 'Docker MCP Toolkit',
    surface:
      'Load Prompt Share from the Official MCP Registry into Docker Desktop’s MCP Toolkit and connect it to Cursor or other local clients through one profile.',
    steps: () =>
      `<p>You need Docker Desktop. In a terminal, make a catalog with Prompt Share in it:</p>${copyRow('docker mcp catalog create promptshare:latest --title "Prompt Share" --server https://registry.modelcontextprotocol.io/v0/servers/io.github.2earl%2Fpromptshare')}<p>Make a profile that uses it:</p>${copyRow('docker mcp profile create --name promptshare --server catalog://promptshare:latest/io-github-2earl-promptshare')}<p>Then sign in:</p>${copyRow('docker mcp oauth authorize io-github-2earl-promptshare')}<p>Connect your assistant to the profile. For Cursor, run this in your project’s folder:</p>${copyRow('docker mcp client connect cursor --profile promptshare')}`,
    note: 'Docker MCP Toolkit pins the registry version in your local catalog and manages the OAuth token centrally for every connected client.',
    howToSteps: () => [
      [
        'Create a Docker MCP catalog',
        'Run docker mcp catalog create promptshare:latest --title "Prompt Share" --server https://registry.modelcontextprotocol.io/v0/servers/io.github.2earl%2Fpromptshare.',
      ],
      [
        'Create a profile and authorize OAuth',
        'Run docker mcp profile create --name promptshare --server catalog://promptshare:latest/io-github-2earl-promptshare, then docker mcp oauth authorize io-github-2earl-promptshare.',
      ],
      [
        'Connect your client',
        'Run docker mcp client connect cursor --profile promptshare (or your preferred client) to expose Prompt Share.',
      ],
    ],
  },
];

/** One assistant's guide: the address, its steps, signing in, what to ask, the others. */
export function assistantGuide(guide: AssistantGuide, address: string, viewer: Viewer): string {
  const path = `/connect/${guide.slug}`;
  const locale = currentLocale();
  const t = (text: string) => translate(text, locale);
  const others = ASSISTANT_GUIDES.filter((g) => g !== guide)
    .map((g) => `<li><a href="/connect/${g.slug}">${g.name}</a></li>`)
    .join('');
  const description = `How to add Prompt Share to ${guide.name} as an MCP server, step by step, then save, find and reuse your prompts and skills from ${guide.name}.`;
  return layout(
    `Add Prompt Share to ${guide.name} as an MCP server`,
    `<div class="doc">
<p class="crumb"><a href="/connect">How to connect</a></p>
<h1>Add Prompt Share to ${guide.name}</h1>
<p class="lede">${guide.surface}</p>
${addressSlip(address)}
<h2>Steps in ${guide.name}</h2>
<div class="guide-steps">${guide.steps(address)}</div>
<p class="muted">${guide.note}</p>
<h2>Sign in with 2earl</h2>
<p>The first time ${guide.name} uses Prompt Share, it opens login.2earl.com. Sign in and tick what it may do: read your prompts and skills, change them, use your shared sessions. You can change this later by connecting again.</p>
<h2>What to ask</h2>
<ul class="example-grid">
<li><strong>“Save this as a prompt called Code review.”</strong> Later, in any assistant: “Use my Code review prompt on this diff.”</li>
<li><strong>“Save this as a skill called release-notes.”</strong> Then, wherever skills are installed: “Install my release-notes skill.”</li>
<li><strong>“Create a session called Trip planning and save where we are.”</strong> Tomorrow, in another assistant: “Load my Trip planning session.”</li>
</ul>
<h2>Other assistants</h2>
<ul class="link-list">${others}</ul>
<p><a href="/connect">Everything about connecting</a>, including the tools, what is stored, limits and <a href="/connect#trouble">what to do if something doesn’t work</a>.</p>
</div>`,
    viewer,
    '/connect',
    {
      path,
      description,
      data: [
        breadcrumb(path, [
          ['How to connect', '/connect'],
          [guide.name, path],
        ]),
        {
          '@type': 'HowTo',
          '@id': `${SITE}${path}#howto`,
          name: t(`Add Prompt Share to ${guide.name}`),
          description: t(description),
          inLanguage: locale,
          step: guide.howToSteps(address).map(([name, text], i) => ({
            '@type': 'HowToStep',
            position: i + 1,
            name: t(name),
            text: t(text),
          })),
        },
      ],
    },
  );
}

/** The tools and what each needs (documentation; a test checks every tool is listed). */
export const TOOL_DOCS: { permission: string; tools: [string, string][] }[] = [
  {
    permission: 'Read your prompts and skills, those shared with you, and public ones',
    tools: [
      ['search_prompts', 'Search by words or tag, page by page; or list the newest'],
      ['get_prompt', 'One prompt with its text; fills its {{variables}}'],
      ['list_prompt_versions', 'Earlier versions of one of yours'],
      ['search_skills', 'Search skills by words or tag, page by page; or list the newest'],
      ['get_skill', 'One skill as its SKILL.md, to follow or install'],
      ['list_skill_versions', 'Earlier versions of one of your skills'],
      ['list_tags', 'Your tags, with how many prompts and skills carry each'],
      ['list_shares', 'Who one of your prompts or skills is shared with'],
      ['get_publish_link', 'The page where you confirm publishing; it publishes nothing'],
    ],
  },
  {
    permission: 'Create, change and delete your prompts and skills',
    tools: [
      ['save_prompt', 'Save a new private prompt'],
      ['update_prompt', 'Change one of yours; what it replaces is kept'],
      ['restore_prompt_version', 'Go back to an earlier version'],
      ['copy_prompt', 'Copy a public or shared prompt into yours'],
      ['unpublish_prompt', 'Make your public prompt private'],
      ['delete_prompt', 'Delete one of yours'],
      ['save_skill', 'Save a new private skill'],
      ['update_skill', 'Change one of your skills; what it replaces is kept'],
      ['restore_skill_version', 'Go back to an earlier version of a skill'],
      ['copy_skill', 'Copy a public or shared skill into yours'],
      ['unpublish_skill', 'Make your public skill private'],
      ['delete_skill', 'Delete one of your skills'],
      ['stop_sharing', 'Stop sharing a prompt or skill with one person'],
      ['remove_shared_with_me', 'Remove something shared with you from your list'],
    ],
  },
  {
    permission: 'Save to and read your shared sessions',
    tools: [
      ['list_sessions', 'Your sessions, with what’s new'],
      ['create_session', 'A new session, optionally starting from one of your prompts'],
      ['load_session', 'By name or ID: the brief, open tasks, what changed, then entries'],
      ['save_to_session', 'Add a note, decision, question, task, summary or artifact'],
      [
        'update_session_brief',
        'Replace the brief without overwriting a newer one; earlier versions stay',
      ],
      ['update_task', 'Mark a task done, or assign it'],
      ['search_session', 'Find entries in one session'],
      ['rename_session', 'Rename a session you own'],
      ['delete_session_entry', 'Delete an entry you wrote'],
      ['delete_session', 'Delete a session you own'],
    ],
  },
];

export function connect(address: string, viewer: Viewer): string {
  const rows = TOOL_DOCS.map(
    (group) =>
      `<tr><th scope="rowgroup" colspan="2">${esc(group.permission)}</th></tr>${group.tools
        .map(([name, does]) => `<tr><td><code>${esc(name)}</code></td><td>${esc(does)}</td></tr>`)
        .join('')}`,
  ).join('');
  return layout(
    'Connect Prompt Share to Claude, ChatGPT, Codex and Gemini',
    `<div class="doc">
<p class="crumb"><a href="/">Prompt Share</a></p>
<h1>How to connect</h1>
<p class="lede">Prompt Share keeps the prompts you reuse and the notes you want to keep, so you can use them from any assistant, and share them with people you choose. It stores only what you or your assistant save; it never reads your chat history.</p>
${addressSlip(address)}
<ol class="steps">
<li><h2>Add the address</h2><p>In your assistant, add a custom connector (or "MCP server") with the address above. Where to find it in each assistant is below.</p></li>
<li><h2>Sign in with 2earl</h2><p>Your assistant opens login.2earl.com. Sign in with Google and tick what it may do. You can change this later by connecting again.</p></li>
<li><h2>Ask for what you need</h2><p>See the examples below.</p></li>
</ol>
<nav class="toc" aria-label="On this page"><a href="#assistants">In each assistant</a><a href="#examples">Examples</a><a href="#tools">Tools</a><a href="#stored">What is stored</a><a href="#limits">Limits</a><a href="#trouble">If something doesn’t work</a></nav>
<h2 id="assistants">In each assistant</h2>
<div class="accordion" data-assistant-tabs>
${ASSISTANT_GUIDES.map(
  (g, n) =>
    `<details name="assistant"${n === 0 ? ' open' : ''}><summary>${g.name}</summary><div class="acc-body">${g.steps(address)}<p><a href="/connect/${g.slug}">Step-by-step guide for ${g.name}</a></p></div></details>`,
).join('\n')}
</div>
<h2 id="examples">Examples</h2>
<ul class="example-grid">
<li><strong>“Save this as a prompt called Code review, tagged review.”</strong> Your assistant saves the text as a private prompt. Later, in any assistant: “Use my Code review prompt on this diff.”</li>
<li><strong>“Find public prompts for meeting notes and copy the best one to my prompts.”</strong> It searches, shows you what it found, and copies the one you pick.</li>
<li><strong>“Create a session called Trip planning and write a brief: Lisbon, 3–7 May, budget 1,500 €.”</strong> Later, in another chat or assistant: “Load my Trip planning session. What’s still open?”</li>
<li><strong>“Add a task to Trip planning for @bo: book the hotel.”</strong> After you invited someone on this site, they see it in their assistant and can mark it done.</li>
<li><strong>“What did we decide about flights in Trip planning?”</strong> It searches that session’s entries.</li>
<li><strong>“Save this as a skill called release-notes.”</strong> Later, in Claude Code: “Install my release-notes skill.” The assistant writes it to your skills folder after you agree.</li>
</ul>
<h2 id="tools">Tools</h2>
<p>What your assistant can be allowed to do, by permission. Assistants ask you before tools that change something.</p>
<details class="fold"><summary>Show all ${String(TOOL_DOCS.reduce((n, group) => n + group.tools.length, 0))} tools</summary>
<div class="table-wrap" tabindex="0" role="region" aria-label="Tools"><table class="table">
<thead><tr><th scope="col">Tool</th><th scope="col">Does</th></tr></thead>
<tbody>${rows}</tbody>
</table></div>
</details>
<h2>Your prompts in the prompt menu</h2>
<p>Assistants that show MCP prompts list your 50 newest prompts there, and <strong>Resume a shared session</strong>. Pick a prompt and it is sent as your message, with its <code>{{variables}}</code> filled in from what you type. Pick Resume, name a session, and the assistant reads its brief and what was saved after it. Only your own prompts are listed: text someone else wrote never goes out as your message.</p>
<p>Making a prompt or skill public, sharing it with someone, and inviting people to a session are only possible here on the website, never through an assistant: text an assistant reads can’t make it share your things.</p>
<h2 id="stored">What is stored</h2>
<ul class="plain">
<li>Your prompts and skills, as you or your assistant saved them.</li>
<li>Session briefs and entries: only text you, your assistant or a member you invited chose to save, encrypted, with who wrote it and when. Prompt Share never records your conversations on its own.</li>
<li>A security log of actions (never their text), kept for 90 days.</li>
</ul>
<p>Download or delete everything from your <a href="https://login.2earl.com/account">2earl account</a>. Details: <a href="https://2earl.com/privacy">privacy policy</a>.</p>
<h2 id="limits">Limits</h2>
<p>Prompts up to ${String(PROMPT_LIMITS.body / 1024)} KB, ${PROMPT_LIMITS.perUser.toLocaleString('en')} per account. Skills up to ${String(SKILL_LIMITS.body / 1024)} KB, ${String(SKILL_LIMITS.perUser)} per account. Session entries up to ${String(SESSION_LIMITS.entry / 1024)} KB, briefs up to ${String(SESSION_LIMITS.brief / 1024)} KB, ${String(SESSION_LIMITS.perSession / 1024 / 1024)} MB per session, ${String(SESSION_LIMITS.ownedPerUser)} sessions per account, ${String(SESSION_LIMITS.membersPerSession)} members per session.</p>
<h2 id="trouble">If something doesn’t work</h2>
<ul class="trouble-grid">
<li><strong>“This app hasn’t been allowed to do this.”</strong> You didn’t tick that permission when signing in. Disconnect and connect again, and tick it.</li>
<li><strong>New tools don’t appear.</strong> Disconnect and connect again; assistants keep the list of tools from when you connected.</li>
<li><strong>Sign-in asks again and again.</strong> Allow cookies for login.2earl.com, or sign out of other Google accounts in that browser and try again.</li>
<li><strong>“Not saved: this looks like a key or password.”</strong> Others can read that session; remove the secret and save again.</li>
<li><strong>“This session is full.”</strong> Delete older entries, or start a new session.</li>
<li>Anything else: <a href="/contact">contact us</a>.</li>
</ul>
</div>`,
    viewer,
    '/connect',
    {
      path: '/connect',
      description:
        'Add Prompt Share to Claude, ChatGPT, Gemini, Codex, Cursor or VS Code in three steps: paste the MCP URL, sign in with 2earl, and use your prompts.',
    },
  );
}

/** How Prompt Share compares to browser extensions, built-in Projects, and local files. */
export function compare(viewer: Viewer): string {
  const locale = currentLocale();
  const t = (text: string) => translate(text, locale);
  const description =
    'Compare Prompt Share (MCP server) with browser extensions, built-in assistant Projects/GPTs, and local Markdown files for managing AI prompts, skills and sessions.';
  return layout(
    'Compare Prompt Share with prompt extensions, Projects and local files',
    `<div class="doc">
<p class="crumb"><a href="/">Prompt Share</a></p>
<h1>How Prompt Share compares</h1>
<p class="lede">There are four common ways to keep reusable AI prompts and context: a remote MCP server like Prompt Share, a browser extension, each assistant’s built-in Projects or Custom GPTs, or local Markdown files. Each fits a different workflow.</p>
<h2>Side-by-side comparison</h2>
<div class="table-wrap" tabindex="0" role="region" aria-label="Side-by-side comparison"><table class="table compare-table">
<thead><tr><th scope="col">Capability</th><th scope="col">Prompt Share (MCP)</th><th scope="col">Browser extensions</th><th scope="col">Built-in Projects / GPTs</th><th scope="col">Local Markdown files</th></tr></thead>
<tbody>
<tr><td>Works across Claude, ChatGPT, Gemini, Codex, Cursor and VS Code</td><td>Yes, one library</td><td>Web tabs only</td><td>Locked to one vendor</td><td>Manual copy-paste or local editor only</td></tr>
<tr><td>No browser extension or page injection</td><td>Yes</td><td>No</td><td>Yes</td><td>Yes</td></tr>
<tr><td>Carry conversation state across assistants</td><td>Yes, encrypted shared sessions</td><td>No</td><td>Within one vendor only</td><td>Manual summaries</td></tr>
<tr><td>Prompt variables (<code>{{name}}</code>) and version history</td><td>Yes, 50 versions kept</td><td>Varies by extension</td><td>No built-in variables</td><td>With Git</td></tr>
<tr><td>Agent skills (<code>SKILL.md</code>)</td><td>Yes, downloadable and installable</td><td>No</td><td>No</td><td>Local folder only</td></tr>
<tr><td>Share privately by email or publish on the web</td><td>Yes, up to 20 people or public URL</td><td>Usually paid team plan</td><td>Limited to same platform</td><td>Via Git or file sharing</td></tr>
<tr><td>REST API for scripts and automation</td><td>Yes, with scoped personal tokens</td><td>Rarely</td><td>No</td><td>Local filesystem</td></tr>
<tr><td>Price</td><td>Free ($0/month)</td><td>Freemium / paid</td><td>Included with assistant plan</td><td>Free</td></tr>
</tbody>
</table></div>
<div class="compare-cards">
<section class="panel">
<h2>When to choose Prompt Share</h2>
<ul class="plain">
<li>You switch between Claude, ChatGPT, Gemini, Codex, Cursor, or VS Code and want one prompt and skill library everywhere.</li>
<li>You want to hand off a conversation’s brief, decisions, and open tasks from one chat or assistant to another, or collaborate with invited people.</li>
<li>You prefer not to grant a browser extension permission to read your tabs and chat history.</li>
</ul>
</section>
<section class="panel">
<h2>When another tool fits better</h2>
<ul class="plain">
<li><strong>Built-in Projects, Custom GPTs, or Gems:</strong> best if you use only one AI provider and need large uploaded reference files attached to every turn.</li>
<li><strong>Local Markdown files in Git:</strong> best if your prompts live strictly inside one repository and should go through code review with the codebase.</li>
<li><strong>Browser extensions:</strong> useful if you only work in web chat tabs that do not yet support remote MCP servers.</li>
</ul>
</section>
</div>
<p class="actions"><a class="button" href="/connect">Connect your assistant</a><a class="text-link" href="/pricing.md">Pricing and limits (Markdown)</a></p>
</div>`,
    viewer,
    '/compare',
    {
      path: '/compare',
      description,
      data: [
        breadcrumb('/compare', [['Compare', '/compare']]),
        {
          '@type': 'WebPage',
          '@id': `${SITE}/compare#page`,
          url: `${SITE}/compare${locale === 'en' ? '' : `?lang=${locale}`}`,
          name: t('How Prompt Share compares'),
          description: t(description),
          inLanguage: locale,
          isPartOf: { '@id': `${SITE}/#website` },
        },
      ],
    },
  );
}

export function signedOutNotice(viewer: Viewer, message: string): string {
  return layout(
    'Sign in',
    `<section class="notice-page"><h1>Sign in</h1><p>${esc(message)}</p><p><a class="button" href="/signin">Sign in with 2earl</a></p></section>`,
    viewer,
  );
}

export function problem(viewer: Viewer, title: string, message: string, status = ''): string {
  return layout(
    title,
    `<section class="notice-page"><h1>${esc(title)}</h1><p>${esc(message)}</p>${status ? `<p class="muted">${esc(status)}</p>` : ''}<p><a href="/">Go to the start page</a></p></section>`,
    viewer,
  );
}

// ---- Who can see it (DESIGN §4.5) -------------------------------------------------------------

/** A public item's chip. Private items have none: private is the default. */
export function visibilityTag(visibility: Visibility): string {
  if (visibility === 'users') return '<span class="tag tag-info">2earl users</span>';
  if (visibility === 'web') return '<span class="tag tag-info">Public on the web</span>';
  return '';
}

/** The three choices, the current one checked. */
function visibilityChoices(current: Visibility, kind: 'prompt' | 'skill'): string {
  const option = (value: Visibility, title: string, hint: string) =>
    `<label class="choice"><input type="radio" name="visibility" value="${value}"${current === value ? ' checked' : ''}><span><strong>${title}</strong><br><span class="hint">${hint}</span></span></label>`;
  return `<fieldset class="visibility"><legend>Who can see it</legend>
${option('private', 'Private', `Only you, and the people you share it with by email.`)}
${option('users', '2earl users', `Everyone signed in with a 2earl account can find, read and copy it, with your handle.`)}
${option('web', 'Anyone on the web', `Anyone with the link can read it without signing in, and search engines can list it. ${kind === 'skill' ? 'Agents can download it.' : 'Signed-in users can copy it.'}`)}
</fieldset>`;
}

/** On an item's own page: who can see it now, and the form that changes it. */
function visibilitySection(
  item: { id: string; visibility: Visibility; status: string },
  kind: 'prompt' | 'skill',
): string {
  const base = kind === 'prompt' ? '/prompts' : '/skills';
  if (item.status !== 'active') {
    return `<section class="panel" aria-labelledby="visibility-title"><h2 id="visibility-title">Who can see it</h2><p>Only you. Moderation restricted this ${kind}: it can’t be shared or made public.</p><p>Why, and how to contest it: <a href="/account">moderation decisions on your account page</a>.</p></section>`;
  }
  return `<section class="panel" aria-labelledby="visibility-title"><h2 id="visibility-title" class="visually-hidden">Who can see it</h2>
<form class="form" method="post" action="${base}/${esc(item.id)}/visibility">
${visibilityChoices(item.visibility, kind)}
<p class="hint">Making it public shows you a preview first.</p>
<p><button class="button button-quiet" type="submit">Change who can see it</button></p>
</form></section>`;
}

// ---- Prompts ----------------------------------------------------------------------------------

/** Your prompts and the ones shared with you: two views of one list, as tabs. */
function promptTabs(current: '/prompts' | '/shared'): string {
  const tab = (href: string, label: string) =>
    `<a href="${href}"${current === href ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<nav class="tabs" aria-label="Prompt lists">${tab('/prompts', 'Yours')}${tab('/shared', 'Shared with you')}</nav>`;
}

export function promptList(prompts: PromptSummary[], query: string): string {
  const rows = prompts
    .map(
      (p) => `<li><a href="/prompts/${esc(p.id)}"><span class="item-title">${esc(p.title)}</span>
<span class="item-meta">${p.visibility !== 'private' ? `${visibilityTag(p.visibility)} ` : ''}${p.shareCount ? `<span class="tag">Shared with ${String(p.shareCount)}</span> ` : ''}${p.description ? esc(p.description) + ' · ' : ''}changed ${timeTag(p.updatedAt)}</span></a></li>`,
    )
    .join('');
  return layout(
    'Your prompts',
    `<div class="title-row"><h1>Your prompts</h1><a class="button" href="/prompts/new">New prompt</a></div>
${promptTabs('/prompts')}
<form class="search" method="get" action="/prompts" role="search" data-live-filter>
<label for="q">Search your prompts</label>
<div class="search-row"><input id="q" name="q" type="search" value="${esc(query)}" maxlength="200"><button class="button button-quiet" type="submit">Search</button></div>
</form>
${query ? `<p class="search-status"><a class="text-link" href="/prompts">Clear search</a></p>` : ''}
${prompts.length ? `<ul class="list card-grid">${rows}</ul>` : `<p class="empty">${query ? 'No prompts match.' : 'No prompts yet. Save one here, or ask your assistant to save one.'}</p>`}`,
    { signedIn: true },
    '/prompts',
  );
}

export interface PromptForm {
  title: string;
  description: string;
  body: string;
  tags: string;
  models: string;
  /** Only when creating: who it will be for. Public choices go through the preview after saving. */
  visibility?: Visibility;
}

/** The share section of the author's prompt page (DESIGN §4.1). */
export interface ShareState {
  shares: Share[];
  error: string | null;
  sharedWith: string | null;
}

function shareSection(
  item: { id: string; visibility: Visibility; status: string },
  state: ShareState,
  kind: 'prompt' | 'skill' = 'prompt',
): string {
  if (item.visibility !== 'private' || item.status !== 'active') return '';
  const base = kind === 'prompt' ? '/prompts' : '/skills';
  const rows = state.shares
    .map(
      (share) => `<li><span>${esc(share.email)}</span>
<form method="post" action="${base}/${esc(item.id)}/shares/${esc(share.id)}/remove"><button class="button button-quiet button-small" type="submit">Stop sharing</button></form></li>`,
    )
    .join('');
  return `<section class="members" aria-labelledby="share-title">
<h2 id="share-title">Share with people</h2>
<p class="hint">${kind === 'prompt' ? 'They can read and copy this prompt on promptshare.cc and through their assistant, with your handle as who shared it.' : 'They can read, copy and install this skill on promptshare.cc and through their assistant, with your handle as who shared it.'} They see your changes, but can’t make any. Prompt Share doesn’t email them: they find it under “Shared with you”.</p>
${state.error ? `<p class="alert" role="alert">${esc(state.error)}</p>` : ''}
${state.sharedWith ? `<p class="muted" role="status">Shared with ${esc(state.sharedWith)}.</p>` : ''}
${rows ? `<ul class="people">${rows}</ul>` : ''}
${
  state.shares.length < SHARE_LIMITS.recipientsPerPrompt
    ? `<form class="inline-form" method="post" action="${base}/${esc(item.id)}/shares">
<label for="shareEmail">Email address of their 2earl account</label>
<div class="search-row"><input id="shareEmail" name="email" type="email" required maxlength="254" autocomplete="off"><button class="button button-quiet" type="submit">Share</button></div>
</form>`
    : `<p class="muted">Shared with ${String(SHARE_LIMITS.recipientsPerPrompt)} people, the most for one ${kind}.</p>`
}
</section>`;
}

export function promptEditor(
  mode: { kind: 'new' } | { kind: 'edit'; prompt: Prompt },
  form: PromptForm,
  error: string | null,
  share: ShareState = { shares: [], error: null, sharedWith: null },
  versionCount = 0,
): string {
  const action = mode.kind === 'new' ? '/prompts' : `/prompts/${esc(mode.prompt.id)}`;
  const heading = mode.kind === 'new' ? 'New prompt' : form.title || 'Prompt';
  const status =
    mode.kind === 'edit'
      ? `<p class="muted">${mode.prompt.visibility === 'web' ? 'Public on the web: anyone can see it. ' : mode.prompt.visibility === 'users' ? 'Public: every 2earl user can see it. ' : share.shares.length ? `Private: only you and the ${String(share.shares.length)} ${share.shares.length === 1 ? 'person' : 'people'} you shared it with can see it. ` : 'Private: only you can see it. '}Changed ${timeTag(mode.prompt.updatedAt)}.${versionCount ? ` <a class="text-link" href="/prompts/${esc(mode.prompt.id)}/versions">${String(versionCount)} earlier ${versionCount === 1 ? 'version' : 'versions'}</a>.` : ''}${mode.prompt.copiedFrom ? ' Copied from a public prompt.' : ''}</p>`
      : '';
  const after =
    mode.kind === 'edit'
      ? `<div class="danger-zone">
${mode.prompt.visibility !== 'private' ? `<a class="text-link" href="/p/${esc(mode.prompt.id)}">See it as others do</a>` : ''}
<a class="text-link danger" href="/prompts/${esc(mode.prompt.id)}/delete">Delete prompt</a>
</div>`
      : '';
  return layout(
    heading,
    `<p class="crumb"><a href="/prompts">Your prompts</a></p>
<h1>${esc(heading)}</h1>
${status}
${error ? `<p class="alert" role="alert">${esc(error)}</p>` : ''}
<form class="form" method="post" action="${action}">
<label for="title">Title</label>
<input id="title" name="title" required maxlength="${String(PROMPT_LIMITS.title)}" value="${esc(form.title)}">
<label for="description">What it is for <span class="optional">optional</span></label>
<input id="description" name="description" maxlength="${String(PROMPT_LIMITS.description)}" value="${esc(form.description)}">
<label for="body">Prompt <span class="optional">parts that change with each use can be variables: {{topic}}, or {{tone=friendly}} with a default</span></label>
<textarea id="body" name="body" required rows="14" class="mono">${esc(form.body)}</textarea>
${mode.kind === 'edit' && mode.prompt.variables.length ? `<p class="muted">${variablesLine(mode.prompt.variables)}</p>` : ''}
<label for="tags">Tags <span class="optional">optional, separated by commas</span></label>
<input id="tags" name="tags" value="${esc(form.tags)}">
<label for="models">Written for <span class="optional">optional, e.g. Claude, GPT-5</span></label>
<input id="models" name="models" value="${esc(form.models)}">
${mode.kind === 'new' ? visibilityChoices(form.visibility ?? 'private', 'prompt') : ''}
<p><button class="button" type="submit">${mode.kind === 'new' ? 'Save prompt' : 'Save changes'}</button></p>
</form>
${mode.kind === 'edit' ? visibilitySection(mode.prompt, 'prompt') : ''}
${mode.kind === 'edit' ? shareSection(mode.prompt, share) : ''}
${after}`,
    { signedIn: true },
    '/prompts',
  );
}

export function confirmDelete(
  what: string,
  name: string,
  action: string,
  back: string,
  consequence: string,
): string {
  return layout(
    `Delete ${what}`,
    `<section class="notice-page"><h1>Delete ${esc(what)} “${esc(name)}”?</h1>
<p>${esc(consequence)} This can’t be undone.</p>
<form method="post" action="${esc(action)}" class="actions">
<button class="button button-danger" type="submit">Delete ${esc(what)}</button>
<a class="text-link" href="${esc(back)}">Keep it</a>
</form></section>`,
    { signedIn: true },
  );
}

// ---- Shared sessions -------------------------------------------------------------------------

export function sessionList(sessions: SessionSummary[], error: string | null): string {
  const rows = sessions
    .map(
      (s) => `<li><a href="/sessions/${esc(s.id)}"><span class="item-title">${esc(s.title)}</span>
<span class="item-meta">${s.newForYou ? `<span class="tag tag-brand">${String(s.newForYou)} new</span> ` : ''}${s.role === 'owner' ? 'Yours' : s.role === 'editor' ? 'You can add to it' : 'You can read it'} · ${String(s.entries)} ${s.entries === 1 ? 'entry' : 'entries'} · ${String(s.members)} ${s.members === 1 ? 'member' : 'members'} · changed ${timeTag(s.updatedAt)}</span></a></li>`,
    )
    .join('');
  return layout(
    'Shared sessions',
    `<h1>Shared sessions</h1>
<p class="lede">A shared session keeps where a conversation stands, so you can continue in another chat, another assistant, or with people you invite.</p>
${error ? `<p class="alert" role="alert">${esc(error)}</p>` : ''}
<form class="inline-form" method="post" action="/sessions">
<label for="title">New session</label>
<div class="search-row"><input id="title" name="title" required maxlength="${String(SESSION_LIMITS.title)}" placeholder="e.g. Trip planning"><button class="button" type="submit">Create session</button></div>
</form>
${sessions.length ? `<ul class="list card-grid">${rows}</ul>` : '<p class="empty">No sessions yet.</p>'}`,
    { signedIn: true },
    '/sessions',
  );
}

export interface SessionPage {
  id: string;
  title: string;
  role: string;
  brief: Entry | null;
  briefVersions: number;
  /** Entries saved after the brief; absent when paging back. */
  briefState?: { entriesSince: number } | null;
  /** Open tasks, newest first; absent when paging back. */
  openTasks?:
    { id: string; title: string; assignee: string | null; assignedToYou: boolean }[] | null;
  /** The kind the entries are filtered by, if any. */
  kind?: EntryKind | undefined;
  entries: Entry[];
  more: boolean;
  members: Member[];
  invitations: Invitation[] | null;
}

const who = (handle: string | null) => (handle ? `@${esc(handle)}` : 'a member without a handle');

export interface EntryDraft {
  text: string;
  label: string;
  kind: EntryKind;
  replyTo: string;
  assignee?: string;
}

export function sessionSearch(
  sessionId: string,
  title: string,
  query: string,
  result: { matches: Entry[]; searched: number; continueBefore: string | null },
): string {
  const rows = result.matches
    .map(
      (e) => `<article class="entry${e.mine ? '' : ' entry-other'}">
<header><span>${e.kind === 'brief' ? '<span class="tag">Brief</span> ' : e.kind !== 'note' ? `<span class="tag">${KIND_NAME[e.kind]}</span> ` : ''}${e.label ? `<strong>${esc(e.label)}</strong> · ` : ''}${e.mine ? 'You' : who(e.author)} · ${timeTag(e.createdAt)}</span></header>
${entryBody(e)}
</article>`,
    )
    .join('');
  return layout(
    `Search: ${query}`,
    `<p class="crumb"><a href="/sessions/${esc(sessionId)}">${esc(title)}</a></p>
<h1>Search this session</h1>
<form class="search" method="get" action="/sessions/${esc(sessionId)}/search" role="search">
<label for="session-q">Words to find</label>
<div class="search-row"><input id="session-q" name="q" type="search" required maxlength="200" value="${esc(query)}"><button class="button button-quiet" type="submit">Search</button></div>
</form>
<p class="muted">${String(result.matches.length)} found in ${String(result.searched)} ${result.searched === 1 ? 'entry' : 'entries'}${result.continueBefore ? ', the newest part of this session' : ''}.</p>
${rows}
${result.continueBefore ? `<p><a href="/sessions/${esc(sessionId)}/search?q=${encodeURIComponent(query)}&amp;before=${esc(result.continueBefore)}">Search older entries</a></p>` : ''}`,
    { signedIn: true },
    '/sessions',
  );
}

export function exportParts(sessionId: string, title: string, parts: number): string {
  const links = Array.from(
    { length: parts },
    (_, i) =>
      `<li><a href="/sessions/${esc(sessionId)}/export?part=${String(i + 1)}">Part ${String(i + 1)} of ${String(parts)}</a></li>`,
  ).join('');
  return layout(
    'Download as Markdown',
    `<p class="crumb"><a href="/sessions/${esc(sessionId)}">${esc(title)}</a></p>
<h1>Download as Markdown</h1>
<p class="lede">This session is large, so it comes in ${String(parts)} files, oldest entries first. The brief is in part 1.</p>
<ul class="people">${links}</ul>`,
    { signedIn: true },
    '/sessions',
  );
}

const KIND_PLURAL: Record<EntryKind, string> = {
  note: 'Notes',
  decision: 'Decisions',
  question: 'Questions',
  task: 'Tasks',
  summary: 'Summaries',
  artifact: 'Artifacts',
};

const KIND_NAME: Record<EntryKind, string> = {
  note: 'Note',
  decision: 'Decision',
  question: 'Question',
  task: 'Task',
  summary: 'Summary',
  artifact: 'Artifact',
};

const reportLink = (sessionId: string, entryId: string) =>
  `<a class="text-link" href="/report?url=${encodeURIComponent(`https://promptshare.cc/sessions/${sessionId}/entries/${entryId}`)}">Report</a>`;

function briefSection(
  session: SessionPage,
  briefDraft: string,
  canWrite: boolean,
  editing: boolean,
): string {
  const brief = session.brief;
  const behind = session.briefState?.entriesSince ?? 0;
  const form = `<form class="form" method="post" action="/sessions/${esc(session.id)}/brief">
<input type="hidden" name="basedOn" value="${esc(brief?.id ?? '')}">
<label class="visually-hidden" for="brief-text">${brief ? 'Brief' : 'Write the brief'}</label>
<textarea id="brief-text" name="brief" rows="10" required class="mono" maxlength="${String(SESSION_LIMITS.brief)}">${esc(briefDraft)}</textarea>
<p><button class="button" type="submit">Save brief</button></p>
</form>`;
  return `<section class="block" aria-labelledby="brief-title">
<div class="block-head"><h2 id="brief-title">Brief</h2>${
    session.briefVersions > 1
      ? `<a class="text-link" href="/sessions/${esc(session.id)}/brief">${String(session.briefVersions - 1)} earlier ${session.briefVersions === 2 ? 'version' : 'versions'}</a>`
      : ''
  }</div>
${
  brief
    ? `<article class="entry entry-brief${brief.mine ? '' : ' entry-other'}" id="brief">
<header><span>${brief.mine ? 'You' : who(brief.author)} · ${timeTag(brief.createdAt)}</span>
<span class="entry-actions">${brief.mine ? '' : reportLink(session.id, brief.id)}</span></header>
<pre>${esc(brief.text)}</pre>
${behind ? `<p class="brief-behind">${String(behind)} ${behind === 1 ? 'entry was' : 'entries were'} saved after this brief. If they change where things stand, update it.</p>` : ''}
</article>`
    : `<p class="empty">No brief yet. The brief says where things stand: the goal, decisions, open questions and next steps. Assistants read it first.</p>`
}
${
  canWrite
    ? brief
      ? `<details class="fold"${editing ? ' open' : ''}><summary>Edit the brief</summary>${form}</details>`
      : form
    : ''
}
</section>`;
}

/** An entry's text: prose in the body font, code and documents as written, in monospace. */
function entryBody(e: Entry): string {
  return e.kind === 'artifact'
    ? `<pre>${esc(e.text)}</pre>`
    : `<div class="entry-text">${esc(e.text)}</div>`;
}

/** Open tasks above the timeline, so nobody has to scroll to find what's left. */
function openTasksSection(session: SessionPage, canWrite: boolean): string {
  const tasks = session.openTasks ?? [];
  if (!tasks.length) return '';
  return `<section class="block" aria-labelledby="tasks-title">
<h2 id="tasks-title">Open tasks <span class="muted">(${String(tasks.length)})</span></h2>
<ul class="task-list">${tasks
    .map(
      (t) =>
        `<li><a class="text-link" href="#entry-${esc(t.id)}">${esc(t.title || 'Task')}</a>${
          t.assignedToYou
            ? ' <span class="tag tag-brand">for you</span>'
            : t.assignee
              ? ` <span class="muted">for @${esc(t.assignee)}</span>`
              : ''
        }${
          canWrite
            ? `<form method="post" action="/sessions/${esc(session.id)}/entries/${esc(t.id)}/task"><input type="hidden" name="status" value="done"><button class="link-button" type="submit">Mark done</button></form>`
            : ''
        }</li>`,
    )
    .join('')}</ul>
</section>`;
}

/** All · Decisions · Tasks …: the kinds as links, the current one marked. */
function kindFilter(session: SessionPage): string {
  const link = (kind: EntryKind | undefined, label: string) =>
    `<a href="/sessions/${esc(session.id)}${kind ? `?kind=${kind}` : ''}#entries-title"${session.kind === kind ? ' aria-current="true"' : ''}>${label}</a>`;
  return `<nav class="chips" aria-label="Show entries of one kind">${link(undefined, 'All')}${ENTRY_KINDS.map((k) => link(k, KIND_PLURAL[k])).join('')}</nav>`;
}

export function briefHistoryPage(sessionId: string, title: string, versions: Entry[]): string {
  const rows = versions
    .map(
      (v, i) => `<article class="entry${v.mine ? '' : ' entry-other'}">
<header><span>${i === 0 ? '<strong>Current</strong> · ' : ''}${v.mine ? 'You' : who(v.author)} · ${timeTag(v.createdAt)}</span>
<span class="entry-actions">${v.mine ? '' : reportLink(sessionId, v.id)}</span></header>
<pre>${esc(v.text)}</pre>
</article>`,
    )
    .join('');
  return layout(
    'Brief history',
    `<p class="crumb"><a href="/sessions/${esc(sessionId)}">${esc(title)}</a></p>
<h1>Brief history</h1>
<p class="lede">The last ${String(SESSION_LIMITS.briefVersions)} versions of the brief, newest first.</p>
${rows}`,
    { signedIn: true },
    '/sessions',
  );
}

export function sessionView(
  session: SessionPage,
  error: string | null,
  draft: EntryDraft,
  newLink: string | null = null,
  briefDraft = '',
): string {
  const canReply = session.role !== 'viewer';
  const entries = session.entries
    .map(
      (
        e,
      ) => `<article class="entry${e.mine ? '' : ' entry-other'}" data-kind="${esc(e.kind)}" id="entry-${esc(e.id)}">
<header><span>${e.kind !== 'note' && e.kind !== 'brief' ? `<span class="tag${e.task ? (e.task.status === 'done' ? ' tag-good' : ' tag-wait') : ''}">${KIND_NAME[e.kind]}${e.task ? ` · ${e.task.status === 'done' ? 'done' : 'open'}` : ''}</span> ` : ''}${e.task?.assignedToYou ? 'for you · ' : e.task?.assignee ? `for @${esc(e.task.assignee)} · ` : ''}${e.label ? `<strong>${esc(e.label)}</strong> · ` : ''}${e.mine ? 'You' : who(e.author)} · ${timeTag(e.createdAt)}${e.replyTo ? ` · <a class="text-link" href="#entry-${esc(e.replyTo)}">in reply</a>` : ''}</span>
<span class="entry-actions">${canReply && e.task ? `<form method="post" action="/sessions/${esc(session.id)}/entries/${esc(e.id)}/task"><input type="hidden" name="status" value="${e.task.status === 'done' ? 'open' : 'done'}"><button class="link-button" type="submit">${e.task.status === 'done' ? 'Reopen' : 'Mark done'}</button></form>` : ''}
${canReply ? `<a class="text-link" href="/sessions/${esc(session.id)}?reply=${esc(e.id)}#text">Reply</a>` : ''}
${e.mine ? '' : reportLink(session.id, e.id)}
${e.mine || session.role === 'owner' ? `<details class="confirm"><summary>Delete</summary><form class="confirm-body" method="post" action="/sessions/${esc(session.id)}/entries/${esc(e.id)}/delete"><p>Delete this entry? This can’t be undone.</p><button class="button button-danger button-small" type="submit">Delete entry</button></form></details>` : ''}</span></header>
${entryBody(e)}
</article>`,
    )
    .join('');
  const last = session.entries.at(-1);
  const canWrite = session.role !== 'viewer';
  const owner = session.role === 'owner';
  const roleName = (role: string) =>
    role === 'owner' ? 'owner' : role === 'editor' ? 'can add entries' : 'can read';
  const members = session.members
    .map(
      (m) =>
        `<li><span>${m.you ? 'You' : who(m.handle)} · ${roleName(m.role)}</span>${
          owner && !m.you
            ? `<form method="post" action="/sessions/${esc(session.id)}/members/${esc(m.uid)}/remove"><button class="link-button danger" type="submit">Remove</button></form>`
            : ''
        }</li>`,
    )
    .join('');
  const invitations = (session.invitations ?? [])
    .map(
      (
        i,
      ) => `<li><span>Link for someone who ${i.role === 'editor' ? 'can add entries' : 'can read'} · valid until ${timeTag(i.expiresAt)}</span>
<form method="post" action="/sessions/${esc(session.id)}/invitations/${esc(i.id)}/revoke"><button class="link-button danger" type="submit">Revoke</button></form></li>`,
    )
    .join('');
  const sharing = `<section class="block members" aria-labelledby="members-title">
<h2 id="members-title">People</h2>
<ul class="people">${members}</ul>
${
  owner
    ? `${newLink ? `${slip('New invitation link · works once, for 7 days', newLink)}<p class="muted">Send it to one person you trust. Everything in this session will be visible to them, and what they write reaches your assistant.</p>` : ''}
<form class="inline-form" method="post" action="/sessions/${esc(session.id)}/invitations">
<label for="role">Invite someone</label>
<div class="search-row"><select id="role" name="role"><option value="editor">They can add entries</option><option value="viewer">They can only read</option></select><button class="button button-quiet" type="submit">Create link</button></div>
</form>
${invitations ? `<ul class="people">${invitations}</ul>` : ''}`
    : `<form method="post" action="/sessions/${esc(session.id)}/leave"><button class="button button-quiet" type="submit">Leave session</button></form>`
}
</section>`;
  const composer = canWrite
    ? `<form class="form composer" method="post" action="/sessions/${esc(session.id)}/entries">
<label for="text">${draft.replyTo ? 'Reply' : 'Add an entry'}</label>
${draft.replyTo ? `<p class="muted">Replying to <a class="text-link" href="#entry-${esc(draft.replyTo)}">this entry</a>. <a class="text-link" href="/sessions/${esc(session.id)}">Cancel</a></p><input type="hidden" name="replyTo" value="${esc(draft.replyTo)}">` : ''}
<textarea id="text" name="text" rows="3" required placeholder="A note, decision, question or task">${esc(draft.text)}</textarea>
<div class="composer-row">
<label class="visually-hidden" for="kind">Kind</label>
<select id="kind" name="kind">${ENTRY_KINDS.map((k) => `<option value="${k}"${draft.kind === k ? ' selected' : ''}>${KIND_NAME[k]}</option>`).join('')}</select>
<button class="button" type="submit">${draft.replyTo ? 'Reply' : 'Add entry'}</button>
</div>
<details class="fold"${draft.label || draft.assignee ? ' open' : ''}><summary>Label${session.members.some((m) => m.handle) ? ' and assignee' : ''}</summary>
<label for="label">Label <span class="optional">a short name, shown in bold</span></label>
<input id="label" name="label" maxlength="${String(SESSION_LIMITS.label)}" value="${esc(draft.label)}">
${
  session.members.some((m) => m.handle)
    ? `<label for="assignee">Assign to <span class="optional">for a task</span></label>
<select id="assignee" name="assignee"><option value="">Nobody</option>${session.members
        .filter((m) => m.handle)
        .map(
          (m) =>
            `<option value="${esc(m.handle ?? '')}"${draft.assignee === m.handle ? ' selected' : ''}>${m.you ? 'You' : `@${esc(m.handle ?? '')}`}</option>`,
        )
        .join('')}</select>`
    : ''
}
</details>
</form>`
    : '';
  return layout(
    session.title,
    `<p class="crumb"><a href="/sessions">Shared sessions</a></p>
<h1>${esc(session.title)}</h1>
<p class="muted">${owner ? 'Yours' : session.role === 'editor' ? 'You can add to it' : 'You can read it'} · ${String(session.members.length)} ${session.members.length === 1 ? 'member' : 'members'} · <a class="text-link" href="#members-title">People${owner ? ' and settings' : ''}</a></p>
${error ? `<p class="alert" role="alert">${esc(error)}</p>` : ''}
<div class="split">
${briefSection(session, briefDraft, canWrite, Boolean(error) && briefDraft !== (session.brief?.text ?? ''))}
${openTasksSection(session, canWrite)}
<section class="block" aria-labelledby="entries-title">
<div class="block-head"><h2 id="entries-title">Entries</h2><a class="text-link" href="/sessions/${esc(session.id)}/export">Download as Markdown</a></div>
${composer}
<div class="toolbar">
${kindFilter(session)}
<form class="search" method="get" action="/sessions/${esc(session.id)}/search" role="search">
<label class="visually-hidden" for="session-q">Search this session</label>
<div class="search-row"><input id="session-q" name="q" type="search" required maxlength="200" placeholder="Search this session"><button class="button button-quiet" type="submit">Search</button></div>
</form>
</div>
${entries || (session.kind ? `<p class="empty">No ${KIND_PLURAL[session.kind].toLowerCase()} yet. <a class="text-link" href="/sessions/${esc(session.id)}">Show all entries</a></p>` : '<p class="empty">No entries yet. Ask your assistant to save where your conversation stands, or add one above.</p>')}
${session.more && last ? `<p><a href="/sessions/${esc(session.id)}?before=${esc(last.id)}${session.kind ? `&kind=${session.kind}` : ''}">Older entries</a></p>` : ''}
</section>
<div class="split-aside">
${sharing}
${
  owner
    ? `<section class="block" aria-labelledby="settings-title">
<h2 id="settings-title" class="visually-hidden">Settings</h2>
<form class="inline-form" method="post" action="/sessions/${esc(session.id)}/rename">
<label for="rename">Rename</label>
<div class="search-row"><input id="rename" name="title" required maxlength="${String(SESSION_LIMITS.title)}" value="${esc(session.title)}"><button class="button button-quiet" type="submit">Rename</button></div>
</form>
<div class="danger-zone"><a class="text-link danger" href="/sessions/${esc(session.id)}/delete">Delete session</a></div>
</section>`
    : ''
}
</div>
</div>`,
    { signedIn: true },
    '/sessions',
  );
}

export function joinPage(
  invitation: {
    title: string;
    owner: string | null;
    role: 'editor' | 'viewer';
    alreadyMember: boolean;
  },
  token: string,
): string {
  return layout(
    'Join a shared session',
    `<h1>Join “${esc(invitation.title)}”?</h1>
<p>${who(invitation.owner)} invited you to their shared session. You ${invitation.role === 'editor' ? 'can read it and add entries' : 'can read it'}.</p>
<p class="muted">Only join sessions of people you trust. What they write there reaches your assistant when it loads the session.</p>
${
  invitation.alreadyMember
    ? '<p>You are already a member.</p>'
    : `<form method="post" action="/join/${esc(token)}" class="actions"><button class="button" type="submit">Join</button><a class="text-link" href="/sessions">Not now</a></form>`
}`,
    { signedIn: true },
  );
}

export function handlePage(
  current: string | null,
  value: string,
  error: string | null,
  returnTo: string | null,
): string {
  return layout(
    'Your handle',
    `<h1>${current ? 'Change your handle' : 'Choose a handle'}</h1>
<p>Your handle is the only thing other 2earl users see of you: as the author of your public prompts, and in shared sessions. It isn’t your name or email.</p>
${error ? `<p class="alert" role="alert">${esc(error)}</p>` : ''}
<form class="form" method="post" action="/welcome${returnTo ? `?return=${encodeURIComponent(returnTo)}` : ''}">
<label for="handle">Handle <span class="optional">3–30 lowercase letters, digits or hyphens</span></label>
<input id="handle" name="handle" required maxlength="30" value="${esc(value)}" autocomplete="username" pattern="[a-z0-9-]{3,30}">
<p><button class="button" type="submit">Save handle</button></p>
</form>`,
    { signedIn: true },
    '/account',
  );
}

/** Public prompts and public skills: two views, as tabs. Signed out, only what is on the web. */
export function explore(
  what: { prompts: PromptSummary[] } | { skills: SkillSummary[] },
  query: string,
  viewer: Viewer = { signedIn: true },
): string {
  const skills = 'skills' in what;
  const path = skills ? '/explore/skills' : '/explore';
  const tab = (href: string, label: string) =>
    `<a href="${href}"${path === href ? ' aria-current="page"' : ''}>${label}</a>`;
  const rows = skills
    ? skillRows(what.skills, false)
    : what.prompts
        .map(
          (p) => `<li><a href="/p/${esc(p.id)}"><span class="item-title">${esc(p.title)}</span>
<span class="item-meta">${p.author ? `@${esc(p.author)}` : ''}${p.description ? ' · ' + esc(p.description) : ''}${p.models.length ? ' · for ' + esc(p.models.join(', ')) : ''}</span></a></li>`,
        )
        .join('');
  const count = skills ? what.skills.length : what.prompts.length;
  return layout(
    skills ? 'Explore public skills' : 'Explore public prompts',
    `<h1>${skills ? 'Public skills' : 'Public prompts'}</h1>
<p class="lede">${
      viewer.signedIn
        ? skills
          ? 'Skills other 2earl users chose to share. Copy one into your own skills to use or change it.'
          : 'Prompts other 2earl users chose to share. Copy one into your own prompts to use or change it.'
        : skills
          ? 'Skills 2earl users published on the web. <a href="/signin?return=/explore/skills">Sign in</a> to copy them and to see what is shared only with 2earl users.'
          : 'Prompts 2earl users published on the web. <a href="/signin?return=/explore">Sign in</a> to copy them and to see what is shared only with 2earl users.'
    }</p>
<nav class="tabs" aria-label="What to explore">${tab('/explore', 'Prompts')}${tab('/explore/skills', 'Skills')}</nav>
<form class="search" method="get" action="${path}" role="search" data-live-filter>
<label for="q">${skills ? 'Search public skills' : 'Search public prompts'}</label>
<div class="search-row"><input id="q" name="q" type="search" value="${esc(query)}" maxlength="200"><button class="button button-quiet" type="submit">Search</button></div>
</form>
${query ? `<p class="search-status"><a class="text-link" href="${path}">Clear search</a></p>` : ''}
${count ? `<ul class="list card-grid">${rows}</ul>` : `<p class="empty">${query ? (skills ? 'No public skills match.' : 'No public prompts match.') : skills ? 'No public skills yet.' : 'No public prompts yet.'}</p>`}`,
    viewer,
    '/explore',
    // Signed out and not searching, the list is the published items' index page (§4.5).
    !viewer.signedIn && !query && count
      ? {
          path,
          description: skills
            ? 'Public agent skills (SKILL.md) published by 2earl users: read, download, or install them in Claude Code, Cursor and other MCP agents.'
            : 'Public AI prompts for Claude, ChatGPT, Gemini and Codex published by 2earl users: read or copy them into your own MCP prompt library.',
          data: [
            breadcrumb(
              path,
              skills
                ? [
                    ['Explore', '/explore'],
                    ['Public skills', '/explore/skills'],
                  ]
                : [['Public prompts', '/explore']],
            ),
            {
              '@type': 'CollectionPage',
              '@id': `${SITE}${path}#collection`,
              url: `${SITE}${path}${currentLocale() === 'en' ? '' : `?lang=${currentLocale()}`}`,
              name: translate(skills ? 'Public skills' : 'Public prompts', currentLocale()),
              inLanguage: currentLocale(),
              isPartOf: { '@id': `${SITE}/#website` },
              mainEntity: {
                '@type': 'ItemList',
                numberOfItems: count,
                itemListElement: (skills
                  ? what.skills.map((k, i) => ({
                      '@type': 'ListItem',
                      position: i + 1,
                      name: k.name,
                      url: `${SITE}/s/${k.id}`,
                    }))
                  : what.prompts.map((p, i) => ({
                      '@type': 'ListItem',
                      position: i + 1,
                      name: p.title,
                      url: `${SITE}/p/${p.id}`,
                    }))
                ).slice(0, 50),
              },
            },
          ],
        }
      : null,
  );
}

export function sharedList(prompts: PromptSummary[], query: string): string {
  const rows = prompts
    .map(
      (p) => `<li><a href="/p/${esc(p.id)}"><span class="item-title">${esc(p.title)}</span>
<span class="item-meta">${p.author ? `from @${esc(p.author)}` : ''}${p.description ? ' · ' + esc(p.description) : ''} · changed ${timeTag(p.updatedAt)}</span></a></li>`,
    )
    .join('');
  return layout(
    'Shared with you',
    `<div class="title-row"><h1>Shared with you</h1></div>
${promptTabs('/shared')}
<p class="lede">Prompts other 2earl users shared with your address. Copy one to change it.</p>
<form class="search" method="get" action="/shared" role="search" data-live-filter>
<label for="q">Search prompts shared with you</label>
<div class="search-row"><input id="q" name="q" type="search" value="${esc(query)}" maxlength="200"><button class="button button-quiet" type="submit">Search</button></div>
</form>
${query ? `<p class="search-status"><a class="text-link" href="/shared">Clear search</a></p>` : ''}
${prompts.length ? `<ul class="list card-grid">${rows}</ul>` : `<p class="empty">${query ? 'No shared prompts match.' : 'Nothing shared with you yet.'}</p>`}`,
    { signedIn: true },
    '/prompts',
  );
}

/**
 * Earlier versions of a prompt, newest first. Each shows what restoring it would change, so the
 * owner sees the difference without comparing two long texts by eye.
 */
export function promptVersionsPage(prompt: Prompt, versions: PromptVersion[]): string {
  const items = versions
    .map((v) => {
      const changes = diffLines(prompt.body, v.body);
      const meta = [
        v.title !== prompt.title ? `title “${esc(v.title)}”` : '',
        v.description !== prompt.description ? 'a different description' : '',
        v.tags.join(',') !== prompt.tags.join(',') ? 'different tags' : '',
        v.models.join(',') !== prompt.models.join(',') ? 'different models' : '',
      ].filter(Boolean);
      return `<li class="version">
<h2>Saved ${timeTag(v.savedAt)}</h2>
<p class="muted">Replaced ${timeTag(v.replacedAt)}${meta.length ? `. Also has ${meta.join(', ')}` : ''}.</p>
${changes.length ? `<p>Restoring it changes the text like this:</p><pre class="prompt-body diff">${esc(changes.join('\n'))}</pre>` : v.body === prompt.body ? '<p>The text is the same as now.</p>' : '<p>The text is too long to compare line by line.</p>'}
<details><summary>Show the whole text</summary><pre class="prompt-body">${esc(v.body)}</pre></details>
<form method="post" action="/prompts/${esc(prompt.id)}/versions/${esc(v.id)}/restore"><button class="button button-quiet" type="submit">Restore this version</button></form>
</li>`;
    })
    .join('');
  return layout(
    `Earlier versions: ${prompt.title}`,
    `<p class="crumb"><a href="/prompts/${esc(prompt.id)}">${esc(prompt.title)}</a></p>
<h1>Earlier versions</h1>
<p class="muted">The newest ${String(PROMPT_LIMITS.versions)} are kept, only for you. Restoring one keeps the current text as a version too, so you can go back.${prompt.visibility !== 'private' ? ' This prompt is public: a restored version is visible to everyone at once.' : ''}</p>
${versions.length ? `<ol class="versions">${items}</ol>` : '<p>No earlier versions yet. One is kept each time you change the prompt.</p>'}`,
    { signedIn: true },
    '/prompts',
  );
}

/** "To fill in when you use it: topic, tone (default: friendly)." Assistants ask for these. */
function variablesLine(variables: PromptVariable[]): string {
  const list = variables
    .map((v) =>
      v.default
        ? `<code>${esc(v.name)}</code> (default: ${esc(v.default)})`
        : `<code>${esc(v.name)}</code>`,
    )
    .join(', ');
  return `To fill in when you use it: ${list}. Your assistant asks for these, or takes them from the conversation.`;
}

/** What becomes visible, and to whom, when an item is made public (the preview, D7). */
function audienceText(audience: Audience, kind: 'prompt' | 'skill', handle: string): string {
  return audience === 'web'
    ? `Anyone will be able to read it at its own address, without signing in, shown exactly like this, with your handle <strong>@${esc(handle)}</strong>. Search engines can list it${kind === 'skill' ? ', and agents can download it' : ''}. Signed-in 2earl users can copy it. Copies people make stay theirs, even if you make it private again later.`
    : `Every signed-in 2earl user will be able to find, read and copy it, shown exactly like this, with your handle <strong>@${esc(handle)}</strong>. Copies people make stay theirs, even if you make it private again later.`;
}

/** The copy action on a public item's page: copying needs an account. */
function copyAction(viewer: Viewer, action: string, signInReturn: string, label: string): string {
  return viewer.signedIn
    ? `<form method="post" action="${esc(action)}"><button class="button" type="submit">${label}</button></form>`
    : `<a class="button" href="/signin?return=${encodeURIComponent(signInReturn)}">Sign in to copy</a>`;
}

export function publicPrompt(
  prompt: Prompt,
  origin: string,
  viewer: Viewer = { signedIn: true },
): string {
  const shared = prompt.sharedWithYou && prompt.visibility === 'private';
  const by = prompt.author ? `@${esc(prompt.author)}` : 'a 2earl user';
  return layout(
    prompt.title,
    `<p class="crumb">${shared ? '<a href="/shared">Shared with you</a>' : '<a href="/explore">Public prompts</a>'}</p>
<h1>${esc(prompt.title)}</h1>
${prompt.visibility !== 'private' ? `<p class="tags-line">${visibilityTag(prompt.visibility)}</p>` : ''}
<p class="muted">${shared ? `Shared with you by ${by}` : prompt.author ? `By @${esc(prompt.author)}` : 'By a 2earl user'}${prompt.models.length ? ` · for ${esc(prompt.models.join(', '))}` : ''} · changed ${timeTag(prompt.updatedAt)}</p>
${prompt.description ? `<p class="lede">${esc(prompt.description)}</p>` : ''}
${
  prompt.variables.length
    ? `<section class="var-filler" data-var-filler hidden aria-labelledby="var-filler-title">
<div class="var-filler-head"><h2 id="var-filler-title">Fill variables</h2><button class="link-button" type="button" data-var-reset>Reset</button></div>
<div class="var-grid">${prompt.variables
        .map(
          (v, idx) =>
            `<div class="var-field"><label for="var-${String(idx)}"><code>${esc(v.name)}</code></label><input id="var-${String(idx)}" type="text" data-var-input="${esc(v.name)}" value="${esc(v.default ?? '')}" placeholder="${esc(v.default ?? v.name)}"></div>`,
        )
        .join('')}</div>
</section>`
    : ''
}
${codePanel('Prompt', prompt.body, true)}
${prompt.variables.length ? `<p class="muted">${variablesLine(prompt.variables)}</p>` : ''}
<div class="actions">
${prompt.mine ? `<a class="button button-quiet" href="/prompts/${esc(prompt.id)}">Edit your prompt</a>` : copyAction(viewer, `/p/${prompt.id}/copy`, `/p/${prompt.id}`, 'Copy to my prompts')}
${prompt.sharedWithYou ? `<form method="post" action="/p/${esc(prompt.id)}/dismiss"><button class="button button-quiet" type="submit">Remove from my list</button></form>` : ''}
<a class="text-link" href="/report?url=${encodeURIComponent(`${origin}/p/${prompt.id}`)}">Report</a>
</div>`,
    viewer,
    shared ? '/prompts' : '/explore',
    prompt.visibility === 'web'
      ? {
          path: `/p/${prompt.id}`,
          localized: false,
          description: summaryLine(prompt.description || prompt.body),
          data: [
            creativeWork(
              `/p/${prompt.id}`,
              prompt.title,
              prompt.description || prompt.body,
              prompt,
              'Prompt',
            ),
            breadcrumb(
              `/p/${prompt.id}`,
              [
                ['Public prompts', '/explore'],
                [prompt.title, `/p/${prompt.id}`],
              ],
              false,
            ),
          ],
        }
      : null,
  );
}

/** A published prompt or skill for search engines: what it is, who wrote it, when it changed. */
function creativeWork(
  path: string,
  name: string,
  about: string,
  item: { author: string | null; updatedAt: string; tags: string[] },
  genre: string,
): Record<string, unknown> {
  return {
    '@type': 'CreativeWork',
    '@id': `${SITE}${path}#item`,
    url: `${SITE}${path}`,
    name,
    description: summaryLine(about),
    genre,
    ...(item.tags.length ? { keywords: item.tags.join(', ') } : {}),
    ...(item.author ? { author: { '@type': 'Person', name: `@${item.author}` } } : {}),
    dateModified: item.updatedAt,
    isPartOf: { '@id': `${SITE}/#website` },
    publisher: { '@id': 'https://2earl.com/#organization' },
  };
}

/** A description for search results: the first 160 characters, on one line, at a word boundary. */
function summaryLine(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim();
  if (line.length <= 160) return line;
  const cut = line.slice(0, 157);
  const space = cut.lastIndexOf(' ');
  return `${(space > 110 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** Said before publishing, while evaluations run (DESIGN §8a). */
const EVALUATION_NOTICE =
  '<p class="muted">After you publish, Claude, an AI model by Anthropic, checks the text against the content rules in the background. You don’t wait for it.</p>';

export function publishPreview(
  prompt: Prompt,
  handle: string,
  audience: Audience,
  evaluated = false,
): string {
  return layout(
    audience === 'web' ? 'Publish on the web' : 'Make public',
    `<p class="crumb"><a href="/prompts/${esc(prompt.id)}">${esc(prompt.title)}</a></p>
<h1>${audience === 'web' ? 'Publish this prompt on the web?' : 'Make this prompt public to 2earl users?'}</h1>
<p>${audienceText(audience, 'prompt', handle)}</p>
<div class="preview">
<h2>${esc(prompt.title)}</h2>
<p class="muted">By @${esc(handle)}${prompt.models.length ? ` · for ${esc(prompt.models.join(', '))}` : ''}</p>
${prompt.description ? `<p>${esc(prompt.description)}</p>` : ''}
<pre class="prompt-body">${esc(prompt.body)}</pre>
</div>
<p class="muted">Check it holds nothing private: names, keys, internal details. Public prompts must follow the <a href="https://2earl.com/terms">terms of use</a>.</p>
${evaluated ? EVALUATION_NOTICE : ''}
<form method="post" action="/prompts/${esc(prompt.id)}/publish" class="actions">
<input type="hidden" name="to" value="${audience}">
<button class="button" type="submit">${audience === 'web' ? 'Publish on the web' : 'Make public to 2earl users'}</button>
<a class="text-link" href="/prompts/${esc(prompt.id)}">Keep it as it is</a>
</form>`,
    { signedIn: true },
    '/prompts',
  );
}

// ---- Skills (DESIGN §4b) ------------------------------------------------------------------------

/** Your skills and the ones shared with you: two views of one list, as tabs. */
function skillTabs(current: '/skills' | '/skills/shared'): string {
  const tab = (href: string, label: string) =>
    `<a href="${href}"${current === href ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<nav class="tabs" aria-label="Skill lists">${tab('/skills', 'Yours')}${tab('/skills/shared', 'Shared with you')}</nav>`;
}

function skillRows(skills: SkillSummary[], own: boolean): string {
  return skills
    .map(
      (
        k,
      ) => `<li><a href="${own ? `/skills/${esc(k.id)}` : `/s/${esc(k.id)}`}"><span class="item-title" translate="no">${esc(k.name)}</span>
<span class="item-meta">${own && k.visibility !== 'private' ? `${visibilityTag(k.visibility)} ` : ''}${own && k.shareCount ? `<span class="tag">Shared with ${String(k.shareCount)}</span> ` : ''}${!own && k.author ? `@${esc(k.author)} · ` : ''}${esc(summaryLine(k.description))}</span></a></li>`,
    )
    .join('');
}

export function skillList(skills: SkillSummary[], query: string): string {
  return layout(
    'Your skills',
    `<div class="title-row"><h1>Your skills</h1><a class="button" href="/skills/new">New skill</a></div>
${skillTabs('/skills')}
<form class="search" method="get" action="/skills" role="search" data-live-filter>
<label for="q">Search your skills</label>
<div class="search-row"><input id="q" name="q" type="search" value="${esc(query)}" maxlength="200"><button class="button button-quiet" type="submit">Search</button></div>
</form>
${query ? `<p class="search-status"><a class="text-link" href="/skills">Clear search</a></p>` : ''}
${skills.length ? `<ul class="list card-grid">${skillRows(skills, true)}</ul>` : `<p class="empty">${query ? 'No skills match.' : 'No skills yet. A skill tells an agent how to do one kind of task: write one here, paste a SKILL.md, or ask your assistant to save one.'}</p>`}`,
    { signedIn: true },
    '/skills',
  );
}

export function sharedSkillList(skills: SkillSummary[], query: string): string {
  return layout(
    'Skills shared with you',
    `<div class="title-row"><h1>Shared with you</h1></div>
${skillTabs('/skills/shared')}
<p class="lede">Skills other 2earl users shared with your address. Copy one to change it.</p>
<form class="search" method="get" action="/skills/shared" role="search" data-live-filter>
<label for="q">Search skills shared with you</label>
<div class="search-row"><input id="q" name="q" type="search" value="${esc(query)}" maxlength="200"><button class="button button-quiet" type="submit">Search</button></div>
</form>
${query ? `<p class="search-status"><a class="text-link" href="/skills/shared">Clear search</a></p>` : ''}
${skills.length ? `<ul class="list card-grid">${skillRows(skills, false)}</ul>` : `<p class="empty">${query ? 'No shared skills match.' : 'Nothing shared with you yet.'}</p>`}`,
    { signedIn: true },
    '/skills',
  );
}

export interface SkillForm {
  name: string;
  description: string;
  body: string;
  tags: string;
  visibility?: Visibility;
}

export function skillEditor(
  mode: { kind: 'new' } | { kind: 'edit'; skill: Skill },
  form: SkillForm,
  error: string | null,
  share: ShareState = { shares: [], error: null, sharedWith: null },
  versionCount = 0,
): string {
  const action = mode.kind === 'new' ? '/skills' : `/skills/${esc(mode.skill.id)}`;
  const heading = mode.kind === 'new' ? 'New skill' : mode.skill.name;
  const skill = mode.kind === 'edit' ? mode.skill : null;
  const status = skill
    ? `<p class="muted">${skill.visibility === 'web' ? 'Public on the web: anyone can see it. ' : skill.visibility === 'users' ? 'Public: every 2earl user can see it. ' : share.shares.length ? `Private: only you and the ${String(share.shares.length)} ${share.shares.length === 1 ? 'person' : 'people'} you shared it with can see it. ` : 'Private: only you can see it. '}Changed ${timeTag(skill.updatedAt)}.${versionCount ? ` <a class="text-link" href="/skills/${esc(skill.id)}/versions">${String(versionCount)} earlier ${versionCount === 1 ? 'version' : 'versions'}</a>.` : ''}${skill.copiedFrom ? ' Copied from another skill.' : ''}</p>`
    : `<p class="lede">A skill tells an agent how to do one kind of task. Agents read its description to decide when to use it, then follow its instructions. It is saved as a SKILL.md that Claude Code and other agents can install.</p>`;
  return layout(
    heading,
    `<p class="crumb"><a href="/skills">Your skills</a></p>
<h1${skill ? ' translate="no"' : ''}>${esc(heading)}</h1>
${status}
${error ? `<p class="alert" role="alert">${esc(error)}</p>` : ''}
<form class="form" method="post" action="${action}">
<label for="name">Name <span class="optional">lowercase letters, digits and hyphens, e.g. release-notes</span></label>
<input id="name" name="name" maxlength="${String(SKILL_LIMITS.name)}" value="${esc(form.name)}" autocomplete="off" spellcheck="false" class="mono">
<label for="description">When to use it <span class="optional">what it does and when an agent should use it; agents choose skills by this</span></label>
<textarea id="description" name="description" rows="3" maxlength="${String(SKILL_LIMITS.description)}">${esc(form.description)}</textarea>
<label for="body">Instructions <span class="optional">Markdown. You can paste a whole SKILL.md: its name and description are read from the top</span></label>
<textarea id="body" name="body" required rows="18" class="mono">${esc(form.body)}</textarea>
<label for="tags">Tags <span class="optional">optional, separated by commas</span></label>
<input id="tags" name="tags" value="${esc(form.tags)}">
${mode.kind === 'new' ? visibilityChoices(form.visibility ?? 'private', 'skill') : ''}
<p><button class="button" type="submit">${mode.kind === 'new' ? 'Save skill' : 'Save changes'}</button></p>
</form>
${skill ? visibilitySection(skill, 'skill') : ''}
${skill ? shareSection(skill, share, 'skill') : ''}
${
  skill
    ? `<div class="danger-zone">
<a class="text-link" href="/s/${esc(skill.id)}/SKILL.md">Download SKILL.md</a>
${skill.visibility !== 'private' ? `<a class="text-link" href="/s/${esc(skill.id)}">See it as others do</a>` : ''}
<a class="text-link danger" href="/skills/${esc(skill.id)}/delete">Delete skill</a>
</div>`
    : ''
}`,
    { signedIn: true },
    '/skills',
  );
}

/** A skill as others see it: public, shared with them, or public on the web. */
export function skillView(
  skill: Skill,
  origin: string,
  viewer: Viewer = { signedIn: true },
): string {
  const shared = skill.sharedWithYou && skill.visibility === 'private';
  const by = skill.author ? `@${esc(skill.author)}` : 'a 2earl user';
  return layout(
    skill.name,
    `<p class="crumb">${shared ? '<a href="/skills/shared">Shared with you</a>' : '<a href="/explore/skills">Public skills</a>'}</p>
<h1 translate="no">${esc(skill.name)}</h1>
${skill.visibility !== 'private' ? `<p class="tags-line">${visibilityTag(skill.visibility)}</p>` : ''}
<p class="muted">${shared ? `Shared with you by ${by}` : `By ${by}`} · changed ${timeTag(skill.updatedAt)}</p>
<p class="lede">${esc(skill.description)}</p>
<div class="actions top-actions">
${skill.mine ? `<a class="button button-quiet" href="/skills/${esc(skill.id)}">Edit your skill</a>` : copyAction(viewer, `/s/${skill.id}/copy`, `/s/${skill.id}`, 'Copy to my skills')}
<a class="button button-quiet" href="/s/${esc(skill.id)}/SKILL.md">Download SKILL.md</a>
</div>
${codePanel('<span translate="no">SKILL.md</span>', skill.body)}
<div class="actions">
${skill.sharedWithYou ? `<form method="post" action="/s/${esc(skill.id)}/dismiss"><button class="button button-quiet" type="submit">Remove from my list</button></form>` : ''}
<a class="text-link" href="/report?url=${encodeURIComponent(`${origin}/s/${skill.id}`)}">Report</a>
</div>
<div class="install-box">
<p class="muted">To install it in Claude Code, save the file as <code>~/.claude/skills/${esc(skill.name)}/SKILL.md</code>. Read it first: a skill is instructions your agent will follow.</p>
${skill.visibility === 'web' ? copyRow(`curl -fsSL "${origin}/s/${skill.id}/SKILL.md" --create-dirs -o ~/.claude/skills/${skill.name}/SKILL.md`) : ''}
</div>`,
    viewer,
    shared ? '/skills' : '/explore',
    skill.visibility === 'web'
      ? {
          path: `/s/${skill.id}`,
          localized: false,
          description: summaryLine(skill.description),
          data: [
            {
              ...creativeWork(
                `/s/${skill.id}`,
                skill.name,
                skill.description,
                skill,
                'Agent skill',
              ),
              encodingFormat: 'text/markdown',
              associatedMedia: {
                '@type': 'MediaObject',
                name: 'SKILL.md',
                contentUrl: `${SITE}/s/${skill.id}/SKILL.md`,
                encodingFormat: 'text/markdown',
              },
            },
            breadcrumb(
              `/s/${skill.id}`,
              [
                ['Public skills', '/explore/skills'],
                [skill.name, `/s/${skill.id}`],
              ],
              false,
            ),
          ],
        }
      : null,
  );
}

/** Earlier versions of a skill, newest first, each with what restoring it would change. */
export function skillVersionsPage(skill: Skill, versions: SkillVersion[]): string {
  const items = versions
    .map((v) => {
      const changes = diffLines(skill.body, v.body);
      const meta = [
        v.name !== skill.name ? `name “${esc(v.name)}”` : '',
        v.description !== skill.description ? 'a different description' : '',
        v.tags.join(',') !== skill.tags.join(',') ? 'different tags' : '',
      ].filter(Boolean);
      return `<li class="version">
<h2>Saved ${timeTag(v.savedAt)}</h2>
<p class="muted">Replaced ${timeTag(v.replacedAt)}${meta.length ? `. Also has ${meta.join(', ')}` : ''}.</p>
${changes.length ? `<p>Restoring it changes the text like this:</p><pre class="prompt-body diff">${esc(changes.join('\n'))}</pre>` : v.body === skill.body ? '<p>The text is the same as now.</p>' : '<p>The text is too long to compare line by line.</p>'}
<details><summary>Show the whole text</summary><pre class="prompt-body">${esc(v.body)}</pre></details>
<form method="post" action="/skills/${esc(skill.id)}/versions/${esc(v.id)}/restore"><button class="button button-quiet" type="submit">Restore this version</button></form>
</li>`;
    })
    .join('');
  return layout(
    `Earlier versions: ${skill.name}`,
    `<p class="crumb"><a href="/skills/${esc(skill.id)}">${esc(skill.name)}</a></p>
<h1>Earlier versions</h1>
<p class="muted">The newest ${String(SKILL_LIMITS.versions)} are kept, only for you. Restoring one keeps the current text as a version too, so you can go back.${skill.visibility !== 'private' ? ' This skill is public: a restored version is visible to everyone at once.' : ''}</p>
${versions.length ? `<ol class="versions">${items}</ol>` : '<p>No earlier versions yet. One is kept each time you change the skill.</p>'}`,
    { signedIn: true },
    '/skills',
  );
}

export function skillPublishPreview(
  skill: Skill,
  handle: string,
  audience: Audience,
  evaluated = false,
): string {
  return layout(
    audience === 'web' ? 'Publish on the web' : 'Make public',
    `<p class="crumb"><a href="/skills/${esc(skill.id)}">${esc(skill.name)}</a></p>
<h1>${audience === 'web' ? 'Publish this skill on the web?' : 'Make this skill public to 2earl users?'}</h1>
<p>${audienceText(audience, 'skill', handle)}</p>
<div class="preview">
<h2 translate="no">${esc(skill.name)}</h2>
<p class="muted">By @${esc(handle)}</p>
<p>${esc(skill.description)}</p>
<pre class="prompt-body">${esc(skill.body)}</pre>
</div>
<p class="muted">Check it holds nothing private: names, keys, internal details, addresses of your own systems. Public skills must follow the <a href="https://2earl.com/terms">terms of use</a>.</p>
${evaluated ? EVALUATION_NOTICE : ''}
<form method="post" action="/skills/${esc(skill.id)}/publish" class="actions">
<input type="hidden" name="to" value="${audience}">
<button class="button" type="submit">${audience === 'web' ? 'Publish on the web' : 'Make public to 2earl users'}</button>
<a class="text-link" href="/skills/${esc(skill.id)}">Keep it as it is</a>
</form>`,
    { signedIn: true },
    '/skills',
  );
}

// ---- Account, contact, report -----------------------------------------------------------------

const PERSON_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="1.75"/><path fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" d="M4 21a8 8 0 0 1 16 0"/></svg>';

/** One row of /account: what it is, where it stands, and the one thing to do about it. */
function settingRow(title: string, status: string, text: string, action: string): string {
  return `<li class="setting">
<div class="setting-text"><h3>${title} ${status}</h3>
<p>${text}</p></div>
<div class="setting-action">${action}</div>
</li>`;
}

export function accountPage(
  handle: string | null,
  decisions: Decision[] = [],
  consent: ConsentDecision | null = null,
  overview: AccountOverview = { prompts: 0, skills: 0, sessions: 0, tokens: 0 },
): string {
  const initial = handle ? esc(handle.slice(0, 1).toUpperCase()) : '';
  const stat = (href: string, value: number, label: string) =>
    `<a href="${href}"><strong>${value.toLocaleString('en')}</strong><span>${label}</span></a>`;
  // Only a missing handle gets the filled button: it is the one thing that blocks sharing.
  const rows = [
    settingRow(
      'Handle',
      handle
        ? `<span class="tag tag-good" translate="no">@${esc(handle)}</span>`
        : '<span class="tag tag-wait">Not chosen</span>',
      handle
        ? 'Others see it on what you publish and share.'
        : 'You need one to make prompts public or share sessions.',
      handle
        ? '<a class="button button-quiet button-small" href="/welcome">Change it</a>'
        : '<a class="button button-small" href="/welcome">Choose a handle</a>',
    ),
    settingRow(
      'Sensitive information',
      consent?.consented
        ? '<span class="tag tag-good">Consented</span>'
        : '<span class="tag">Not consented</span>',
      consent?.consented
        ? 'You consented to Prompt Share storing sensitive information you save.'
        : 'Whether Prompt Share may store sensitive information you save, such as health details.',
      `<a class="button button-quiet button-small" href="/consent">${consent?.consented ? 'Withdraw consent' : 'Review'}</a>`,
    ),
    settingRow(
      'API tokens',
      overview.tokens
        ? `<span class="tag tag-info">${String(overview.tokens)} active</span>`
        : '<span class="tag">None</span>',
      'Tokens let your own scripts and tools use Prompt Share as you, through the <a href="/api">API</a>.',
      '<a class="button button-quiet button-small" href="/account/tokens">Manage API tokens</a>',
    ),
    settingRow(
      'Your data',
      '',
      'Download everything Prompt Share holds about you, or delete your account, from your 2earl account. Deleting it deletes your prompts, your skills, your sessions and your entries in other people’s sessions.',
      '<a class="button button-quiet button-small" href="https://login.2earl.com/account">Open your 2earl account</a>',
    ),
  ].join('');
  return layout(
    'Account',
    `<div class="account-head">
<span class="avatar${handle ? '' : ' avatar-empty'}" aria-hidden="true" translate="no">${handle ? initial : PERSON_ICON}</span>
<div class="account-who"><h1>Account</h1>
<p class="muted">${handle ? `Signed in with your 2earl account as <strong translate="no">@${esc(handle)}</strong>.` : 'Signed in with your 2earl account.'}</p></div>
<form method="post" action="/signout"><button class="button button-quiet button-small" type="submit">Sign out</button></form>
</div>
<nav class="stats stats-3" aria-label="What you keep">
${stat('/prompts', overview.prompts, 'Prompts')}
${stat('/skills', overview.skills, 'Skills')}
${stat('/sessions', overview.sessions, 'Sessions')}
</nav>
<section aria-labelledby="settings-title">
<h2 id="settings-title">Settings</h2>
<ul class="settings">${rows}</ul>
</section>
${decisionsList(decisions)}`,
    { signedIn: true },
    '/account',
  );
}

export interface ContactForm {
  name: string;
  email: string;
  body: string;
}

export function contactPage(viewer: Viewer, form: ContactForm, errors: Errors): string {
  return layout(
    'Contact',
    `<h1>Contact</h1>
<p>Questions, problems, or anything about your data. You can also write to <a href="mailto:legal@2earl.com">legal@2earl.com</a>. To report content, use <a href="/report">Report content</a>.</p>
<form class="form" method="post" action="/contact" novalidate>
<label for="name">Name <span class="optional">optional</span></label>
<input id="name" name="name" maxlength="${String(MESSAGE_LIMITS.name)}" value="${esc(form.name)}" autocomplete="name"${invalid(errors, 'name')}>
${errorText(errors, 'name')}
<label for="email">Email, for the answer</label>
<input id="email" name="email" type="email" required maxlength="${String(MESSAGE_LIMITS.email)}" value="${esc(form.email)}" autocomplete="email"${invalid(errors, 'email')}>
${errorText(errors, 'email')}
<label for="body">Message</label>
<textarea id="body" name="body" rows="8" required maxlength="${String(MESSAGE_LIMITS.body)}"${invalid(errors, 'body')}>${esc(form.body)}</textarea>
${errorText(errors, 'body')}
<p><button class="button" type="submit">Send message</button></p>
</form>`,
    viewer,
    '/contact',
  );
}

export interface ReportForm {
  contentUrl: string;
  category: string;
  body: string;
  name: string;
  email: string;
  goodFaith: boolean;
}

export function reportPage(
  viewer: Viewer,
  form: ReportForm,
  errors: Errors,
  origin: string,
): string {
  const options = Object.entries(CATEGORIES)
    .map(
      ([value, label]) =>
        `<label class="choice"><input type="radio" name="category" value="${value}"${form.category === value ? ' checked' : ''} required> ${esc(label)}</label>`,
    )
    .join('');
  return layout(
    'Report content',
    `<h1>Report content</h1>
<p>Tell us about a prompt, skill or session entry on Prompt Share that is illegal or breaks the <a href="https://2earl.com/terms">terms of use</a>. Anyone can report, with or without an account. A person reads every report.</p>
<form class="form" method="post" action="/report" novalidate>
<label for="contentUrl">Link to the content</label>
<input id="contentUrl" name="contentUrl" type="url" required placeholder="${esc(origin)}/…" value="${esc(form.contentUrl)}"${invalid(errors, 'contentUrl')}>
${errorText(errors, 'contentUrl')}
<fieldset${invalid(errors, 'category')}><legend>Why are you reporting it?</legend>${options}</fieldset>
${errorText(errors, 'category')}
<label for="body">Explain why</label>
<textarea id="body" name="body" rows="7" required maxlength="${String(MESSAGE_LIMITS.body)}"${invalid(errors, 'body')}>${esc(form.body)}</textarea>
${errorText(errors, 'body')}
<label for="name">Your name</label>
<input id="name" name="name" maxlength="${String(MESSAGE_LIMITS.name)}" value="${esc(form.name)}" autocomplete="name"${invalid(errors, 'name')}>
${errorText(errors, 'name')}
<label for="email">Your email, for our decision</label>
<input id="email" name="email" type="email" maxlength="${String(MESSAGE_LIMITS.email)}" value="${esc(form.email)}" autocomplete="email"${invalid(errors, 'email')}>
${errorText(errors, 'email')}
<p class="hint">Name and email are needed unless the report concerns child sexual abuse.</p>
<label class="choice"><input type="checkbox" name="goodFaith" value="yes"${form.goodFaith ? ' checked' : ''}${invalid(errors, 'goodFaith')}> I believe what I am reporting is accurate and complete, and I report it in good faith.</label>
${errorText(errors, 'goodFaith')}
<p><button class="button" type="submit">Send report</button></p>
</form>`,
    viewer,
    '/report',
  );
}

export function thanks(
  viewer: Viewer,
  kind: 'contact' | 'report',
  id: string,
  withEmail: boolean,
  receiptEmailed = false,
): string {
  const title = kind === 'report' ? 'Report received' : 'Message sent';
  const next =
    kind === 'report'
      ? `A person will review it${withEmail ? ' and email you the decision' : ''}. Reference: ${id}.${receiptEmailed ? ' We also emailed you this confirmation.' : ''}`
      : `We’ll answer by email. Reference: ${id}.`;
  return layout(
    title,
    `<section class="notice-page"><h1>${title}</h1><p>${esc(next)}</p><p><a href="/">Go to the start page</a></p></section>`,
    viewer,
  );
}

// ---- Statements of reasons (the admin pages are in admin-pages.ts) ----------------------------

export const when = (seconds: number) => date(new Date(seconds * 1000).toISOString());

export function consentPage(decision: ConsentDecision | null, returnTo: string | null): string {
  const action = `/consent${returnTo ? `?return=${encodeURIComponent(returnTo)}` : ''}`;
  return layout(
    'Sensitive information',
    `<h1>Sensitive information</h1>
<p>Some people keep notes about their health, beliefs or similar private matters in their prompts, skills or sessions. The law protects this kind of information specially, so Prompt Share stores it only with your explicit consent.</p>
<div class="preview"><p>${esc(SENSITIVE_CONSENT_TEXT)}</p></div>
<p class="muted">Your answer doesn’t change anything else: you can use Prompt Share either way. Without consent, please don’t save such information. ${
      decision
        ? `You last answered on ${esc(when(decision.decidedAt))}: ${decision.consented ? 'you consented' : 'you didn’t consent'}.`
        : ''
    }</p>
<div class="actions">
<form method="post" action="${esc(action)}"><input type="hidden" name="decision" value="yes"><button class="button" type="submit">I consent</button></form>
<form method="post" action="${esc(action)}"><input type="hidden" name="decision" value="no"><button class="button button-quiet" type="submit">${decision?.consented ? 'Withdraw consent' : 'I don’t consent'}</button></form>
</div>
<p class="muted">If you withdraw consent, Prompt Share can’t find such information for you: delete the prompts, skills and entries that hold it, or your whole account at <a href="https://login.2earl.com/account">login.2earl.com</a>.</p>`,
    { signedIn: true },
    '/account',
  );
}

export function decisionsList(decisions: Decision[]): string {
  if (!decisions.length) return '';
  const rows = decisions
    .map(
      (
        d,
      ) => `<li><a href="/decisions/${esc(d.id)}"><span class="item-title">${esc(d.contentTitle ?? 'Your account')}</span>
<span class="item-meta">${esc(ACTIONS[d.action])} · ${esc(when(d.createdAt))}</span></a></li>`,
    )
    .join('');
  return `<section class="panel"><h2>Moderation decisions about your content</h2><ul class="list">${rows}</ul></section>`;
}

export function decisionPage(decision: Decision, contested: boolean): string {
  const ground =
    decision.ground === 'illegal'
      ? `Illegal content${decision.law ? `: ${esc(decision.law)}` : ''}`
      : decision.ground === 'terms'
        ? 'The <a href="https://2earl.com/terms">terms of use</a>'
        : '—';
  return layout(
    'Moderation decision',
    `<p class="crumb"><a href="/account">Account</a></p>
<h1>Moderation decision</h1>
<dl class="details">
<dt>About</dt><dd>${esc(decision.contentTitle ?? 'Your account')}</dd>
<dt>Decision</dt><dd>${esc(ACTIONS[decision.action])}</dd>
${decision.untilAt ? `<dt>Until</dt><dd>${esc(when(decision.untilAt))}</dd>` : ''}
<dt>Date</dt><dd>${esc(when(decision.createdAt))}</dd>
<dt>Ground</dt><dd>${ground}</dd>
<dt>Started by</dt><dd>${decision.reportBased ? 'A report from someone else' : decision.foundByClaude ? 'Our automated check: Claude, an AI model by Anthropic, compares prompts and skills with the content rules' : 'Our own review'}</dd>
<dt>Automated?</dt><dd>${
      decision.automated
        ? decision.confirmedAt
          ? 'It was blocked automatically. A person has reviewed it since and agreed.'
          : 'Yes. It was blocked automatically, and a person reviews it next. You can contest it now.'
        : 'No. A person reviewed the content and decided.'
    }</dd>
</dl>
<h2>Reasons</h2>
<pre class="prompt-body">${esc(decision.explanation)}</pre>
<h2>If you disagree</h2>
${
  contested
    ? '<p>You contested this decision. A person will review it and you’ll see the outcome here.</p>'
    : `<p>Tell us why, and a person will review the decision again. You can also turn to an out-of-court dispute settlement body or a court.</p>
<form class="form" method="post" action="/decisions/${esc(decision.id)}/contest">
<label for="body">Why the decision is wrong</label>
<textarea id="body" name="body" rows="6" required maxlength="10000"></textarea>
<p><button class="button" type="submit">Contest the decision</button></p>
</form>`
}`,
    { signedIn: true },
    '/account',
  );
}

// ---- REST API (DESIGN §6b) --------------------------------------------------------------------

export const dateOf = (seconds: number) => timeTag(new Date(seconds * 1000).toISOString());

/** A token expiring within this many days shows a chip saying so. */
const TOKEN_SOON_DAYS = 14;

export interface TokensPageOptions {
  /** The token just created: shown once, in full. */
  created?: { id: string; token: string; name: string } | null;
  error?: string | null;
  form?: { name: string; scopes: string[]; days: number };
  /** The site's origin, for the example call. */
  site?: string;
  /** Now, in seconds. */
  now?: number;
}

/** The signed-in person's API tokens: see them, create one, revoke them (DESIGN §9b). */
export function tokensPage(tokens: ApiToken[], options: TokensPageOptions = {}): string {
  const { created = null, error = null, site = SITE } = options;
  const form = options.form ?? { name: '', scopes: ['read'], days: 90 };
  const now = options.now ?? Math.floor(Date.now() / 1000);
  const day = 24 * 60 * 60;
  const at = (seconds: number) => timeTag(new Date(seconds * 1000).toISOString(), now * 1000);
  const scopeTags = (t: ApiToken) =>
    t.scopes.map((s) => `<span class="tag" translate="no">${s}</span>`).join('');
  const rows = tokens
    .map((t) => {
      const daysLeft = Math.ceil((t.expiresAt - now) / day);
      const status =
        created?.id === t.id
          ? '<span class="tag tag-good">New</span>'
          : daysLeft <= TOKEN_SOON_DAYS
            ? `<span class="tag tag-wait">${daysLeft <= 1 ? 'Expires in 1 day' : `Expires in ${String(daysLeft)} days`}</span>`
            : '';
      return `<li class="token${created?.id === t.id ? ' token-new' : ''}">
<div class="token-text">
<h3><span class="token-name">${esc(t.name)}</span>${status}</h3>
<p class="token-scopes"><code translate="no">${esc(t.prefix)}…</code>${scopeTags(t)}</p>
<p class="token-dates"><span>Created ${at(t.createdAt)}</span><span>${t.lastUsedAt ? `Last used ${at(t.lastUsedAt)}` : 'Never used'}</span><span>Expires ${at(t.expiresAt)}</span></p>
</div>
<details class="confirm"><summary aria-label="Revoke ${esc(t.name)}">Revoke</summary><form class="confirm-body" method="post" action="/account/tokens/${esc(t.id)}/revoke"><p>Revoke this token? Scripts using it stop working at once.</p><button class="button button-danger button-small" type="submit">Revoke token</button></form></details>
</li>`;
    })
    .join('');
  const scopeBox = (scope: (typeof API_SCOPES)[number]) =>
    `<label class="choice"><input type="checkbox" name="scopes" value="${scope}"${form.scopes.includes(scope) ? ' checked' : ''}><span><strong translate="no">${scope}</strong><br><span class="hint">${SCOPE_TEXT[scope]}${scope === 'write' ? '. Includes read' : ''}</span></span></label>`;
  const lifetime = (days: number) =>
    `<label class="choice choice-card"><input type="radio" name="days" value="${String(days)}"${form.days === days ? ' checked' : ''} required><span><strong>${String(days)} days</strong><br><span class="hint">until ${at(now + days * day)}</span></span></label>`;
  const full = tokens.length >= TOKEN_LIMITS.perUser;
  const createdCard = created
    ? `<section class="token-created" id="result" aria-labelledby="created-title">
<h2 id="created-title">Copy your new token now</h2>
<p>Prompt Share keeps only a fingerprint of “${esc(created.name)}” and can’t show it again. Put it where your script reads secrets, never in code you share.</p>
${slip(`Your new token “${esc(created.name)}” · shown only now`, created.token)}
<p class="hint">Check that it works:</p>
${copyRow(`curl ${site}${API_BASE}/me -H "Authorization: Bearer ${created.token}"`)}
</section>`
    : '';
  const createForm = full
    ? `<p class="empty">You have ${String(TOKEN_LIMITS.perUser)} tokens, the most one account can. Revoke one to create another.</p>`
    : `<form class="form token-form" method="post" action="/account/tokens#result">
<label for="token-name">Name</label>
<input id="token-name" name="name" required maxlength="${String(TOKEN_LIMITS.name)}" value="${esc(form.name)}" placeholder="e.g. Backup script" autocomplete="off" aria-describedby="token-name-hint">
<p class="hint" id="token-name-hint">What it is for, so you recognise it later.</p>
<fieldset><legend>What it may do</legend>${API_SCOPES.map(scopeBox).join('')}</fieldset>
<fieldset><legend>Works for</legend><div class="choice-row">${TOKEN_LIMITS.lifetimes.map(lifetime).join('')}</div></fieldset>
<p class="hint">Anyone who has the token can act as you until it expires or you revoke it, so keep it like a password.</p>
<p><button class="button" type="submit">Create token</button></p>
</form>`;
  return layout(
    'API tokens',
    `<p class="crumb"><a href="/account">Account</a></p>
<h1>API tokens</h1>
<p class="lede">Tokens let your own scripts and tools use Prompt Share as you, through the <a href="/api">API</a>.</p>
${createdCard}
<section class="tokens" aria-labelledby="tokens-title">
<h2 id="tokens-title">Your tokens <span class="tag">${String(tokens.length)} of ${String(TOKEN_LIMITS.perUser)}</span></h2>
${tokens.length ? `<ul class="token-list">${rows}</ul>` : '<p class="empty">No tokens yet. Create one below, then send it with each call to the <a href="/api">API</a>.</p>'}
</section>
<section class="tokens" aria-labelledby="create-title">
<h2 id="create-title">Create a token</h2>
${error ? `<p class="alert" id="result" role="alert">${esc(error)}</p>` : ''}
${createForm}
</section>`,
    { signedIn: true },
    '/account',
  );
}

/** The API guide: how to get a token, make a call, and every endpoint. Public, for search. */
export function apiDocs(site: string, viewer: Viewer): string {
  const groups = [...new Set(ENDPOINTS.map((e) => e.group))];
  const table = groups
    .map(
      (group) =>
        `<tr><th scope="rowgroup" colspan="3">${group}</th></tr>${ENDPOINTS.filter(
          (e) => e.group === group,
        )
          .map(
            (e) =>
              `<tr><td translate="no"><code class="endpoint-code" data-method="${e.method}">${e.method} ${esc(e.path)}</code></td><td>${inlineCode(e.summary)}</td><td>${e.scope ? `<span class="tag">${e.scope}</span>` : ''}</td></tr>`,
          )
          .join('')}`,
    )
    .join('');
  const base = `${site}${API_BASE}`;
  return layout(
    'Prompt Share API: prompts, skills and sessions over HTTP',
    `<div class="doc">
<p class="crumb"><a href="/">Prompt Share</a></p>
<h1>Prompt Share API</h1>
<p class="lede">The API does what your assistant does through MCP, for your own scripts and tools: search, save and change prompts and skills, install skills, read and write shared sessions. It acts as you, with a personal token only a signed-in person can create.</p>
<nav class="toc" aria-label="On this page"><a href="#token">Get a token</a><a href="#call">Make a call</a><a href="#permissions">Permissions</a><a href="#errors">Errors and limits</a><a href="#endpoints">Endpoints</a></nav>
<h2 id="token">Get a token</h2>
<ol class="steps">
<li><h3>Sign in</h3><p>With your 2earl account. The API isn’t open to anyone without one.</p></li>
<li><h3>Create a token</h3><p>On Account → API tokens: name it, tick what it may do, and choose how long it works (30, 90 or 365 days).</p></li>
<li><h3>Keep it secret</h3><p>It is shown once. Put it where your script reads secrets, never in code you share. Revoke it there when you no longer need it.</p></li>
</ol>
<p><a class="button" href="/account/tokens">Create a token</a></p>
<h2 id="call">Make a call</h2>
<p>Send the token in the Authorization header. Requests and answers are JSON.</p>
<p>Your prompts about code review:</p>
${copyRow(`curl "${base}/prompts?q=review&scope=mine" -H "Authorization: Bearer $PROMPTSHARE_TOKEN"`)}
<p>Save a prompt:</p>
${copyRow(`curl -X POST "${base}/prompts" -H "Authorization: Bearer $PROMPTSHARE_TOKEN" -H "Content-Type: application/json" -d '{"title":"Code review","body":"Review this diff. Focus on {{focus}}."}'`)}
<p>Install one of your skills in Claude Code:</p>
${copyRow(`mkdir -p ~/.claude/skills/release-notes && curl "${base}/skills/release-notes/SKILL.md" -H "Authorization: Bearer $PROMPTSHARE_TOKEN" -o ~/.claude/skills/release-notes/SKILL.md`)}
<p>Every endpoint, with its parameters and answers: the <a href="${API_BASE}/openapi.json">OpenAPI document</a>. Import it into Postman, Bruno or a code generator.</p>
<h2 id="permissions">Permissions</h2>
<ul class="plain">${API_SCOPES.map((scope) => `<li><code>${scope}</code>: ${SCOPE_TEXT[scope]}.</li>`).join('')}</ul>
<p><code>write</code> includes <code>read</code>. Sessions hold whole conversations, so they need their own permission.</p>
<p>Making a prompt or skill public, sharing it with someone new, and inviting people to a session are only possible on the website, never with a token: something that reads a token’s output can’t make your things public. Making them private, and stopping sharing, work through the API.</p>
<h2 id="errors">Errors and limits</h2>
<p>An error is a status code and <code>{"error": {"code", "message"}}</code>, with a sentence you can show a person.</p>
<ul class="trouble-grid">
<li><strong>401 unauthorized</strong> The token is missing, unknown, expired or revoked.</li>
<li><strong>403 forbidden</strong> The token wasn’t allowed this permission. Create one that is.</li>
<li><strong>404 not_found</strong> Nothing with that ID that you can see.</li>
<li><strong>400 invalid</strong> Something in the request isn’t right; the message says what.</li>
<li><strong>409 conflict</strong> Someone changed a session’s brief since you read it: load it again and merge.</li>
<li><strong>429 rate_limited</strong> More than 120 requests in a minute with one token.</li>
</ul>
<p>Lists come in pages of up to 50: pass <code>nextCursor</code> as <code>cursor</code> for the next one. The same limits apply as on the website and through assistants, and the same rules: another user’s text is theirs.</p>
<h2 id="endpoints">Endpoints</h2>
<p>All under <code>${esc(base)}</code>.</p>
<div class="table-wrap" tabindex="0" role="region" aria-label="Endpoints"><table class="table api-table">
<thead><tr><th scope="col">Endpoint</th><th scope="col">Does</th><th scope="col">Needs</th></tr></thead>
<tbody>${table}</tbody>
</table></div>
</div>`,
    viewer,
    '/api',
    {
      path: '/api',
      description:
        'Prompt Share REST API: search, save and update prompts, download SKILL.md skills, and read or write shared sessions with a personal API token.',
      data: [
        breadcrumb('/api', [['API', '/api']]),
        {
          '@type': 'TechArticle',
          '@id': `${SITE}/api#article`,
          headline: translate('Prompt Share API', currentLocale()),
          description: translate(
            'Prompt Share REST API: search, save and update prompts, download SKILL.md skills, and read or write shared sessions with a personal API token.',
            currentLocale(),
          ),
          inLanguage: currentLocale(),
          url: `${SITE}/api${currentLocale() === 'en' ? '' : `?lang=${currentLocale()}`}`,
          publisher: { '@id': 'https://2earl.com/#organization' },
        },
      ],
    },
  );
}
