import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  LOCALE_COOKIE_MAX_AGE,
  isLocale,
  localizeHtml,
  pickLocale,
  withLocale,
} from './i18n';
import { Hono } from 'hono';
import { audit } from '../audit';
import { API_BASE, createApi } from '../api/routes';
import { openApiDocument } from '../api/openapi';
import { accountOverview } from '../account';
import { TokenError, createToken, listTokens, revokeToken } from '../api/tokens';
import { needsAsking, recordSensitiveConsent, sensitiveConsent } from '../consent';
import { waitingCounts } from '../admin';
import { evaluationSettings } from '../evaluations';
import { sendReceipt } from '../notices';
import { SETTINGS, isOn } from '../settings';
import { adminRole } from '../staff';
import { decisionAbout, decisionsAbout } from '../moderation';
import { ProfileError, handleOf, setHandle } from '../profiles';
import {
  ShareError,
  dismissShare,
  listShares,
  sharePrompt,
  shareSkill,
  unsharePrompt,
} from '../shares';
import {
  SkillError,
  copySkill,
  deleteSkill,
  getSkill,
  getWebSkill,
  publishSkill,
  restoreSkillVersion,
  saveSkill,
  skillVersions,
  searchSkills,
  searchWebSkills,
  skillMd as skillFileText,
  unpublishSkill,
  updateSkill,
  webSkillIds,
  type Skill,
} from '../skills';
import { isAudience, isVisibility, type Visibility } from '../visibility';
import {
  PromptError,
  copyPrompt,
  deletePrompt,
  getPrompt,
  getWebPrompt,
  searchWebPrompts,
  webPromptIds,
  publishPrompt,
  savePrompt,
  searchPrompts,
  unpublishPrompt,
  updatePrompt,
  listPromptVersions,
  promptVersions,
  restorePromptVersion,
  type Prompt,
} from '../prompts';
import {
  SessionError,
  acceptInvitation,
  createInvitation,
  createSession,
  deleteEntry,
  deleteSession,
  listInvitations,
  listMembers,
  listSessions,
  BriefConflict,
  briefHistory,
  loadSession,
  renameSession,
  updateBrief,
  updateTask,
  searchSession,
  exportSession,
  ENTRY_KINDS,
  type EntryKind,
  previewInvitation,
  removeMember,
  revokeInvitation,
  saveToSession,
} from '../sessions';
import {
  SignInError,
  clientMetadata,
  createWebSession,
  currentSession,
  endWebSession,
  finishSignIn,
  startSignIn,
  SESSION_ABSOLUTE_SECONDS,
  SIGNIN_TTL_SECONDS,
  clientId,
} from './auth';
import {
  CONTENT_SIGNAL,
  CRAWLER_FILES,
  DISCOVERY_LINKS,
  INDEXABLE,
  ANALYTICS_CSP,
  INDEXNOW_KEY_PATH,
  PUBLIC_MEDIA,
  SECURITY_HEADERS,
  SESSION_COOKIE,
  SIGNIN_COOKIE,
  isSameOrigin,
  readCookie,
  safeReturnTo,
  setCookie,
  underRateLimit,
  type AppContext,
  type AppEnv,
} from './http';
import { notifyOwner, storeMessage, validateContact, validateReport } from './messages';
import * as pages from './pages';
import * as boardPages from './board-pages';
import {
  FeedbackError,
  createFeedback,
  deleteFeedback,
  feedbackCounts,
  getFeedback,
  isFeedbackStatus,
  listFeedback,
  toggleVote,
  validateFeedback,
  type FeedbackErrors,
  type FeedbackInput,
} from '../feedback';
import {
  apiCatalog,
  authMd,
  CATALOG_TYPE,
  llmsTxt,
  openApi,
  pricingMd,
  protectedResource,
  serverCard,
} from './catalog';
import { toMarkdown, tokenEstimate, wantsMarkdown } from './markdown';
import { loginSignOutUrl, readAccountLocale, saveAccountLocale } from './account-locale';
import { SKILL_NAME, skillMd, skillsIndex } from './skills';
import { registerAdmin } from './admin';
import { searchDeps } from '../search';

/** The website at promptshare.cc (docs/DESIGN.md §3, phase C1). */

/** Entries written on the website say so, where assistants' entries name their client ID. */
export const WEBSITE_CLIENT = 'promptshare.cc';

const list = (value: string) =>
  value
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);

const text = (value: unknown) => (typeof value === 'string' ? value : '');

function html(c: AppContext, body: string, status: 200 | 400 | 403 | 404 | 429 | 500 = 200) {
  return c.html(body, status);
}

export function createApp(now: () => number) {
  const app = new Hono<AppEnv>();

  // Markdown for agents (docs/DESIGN.md §9c): the indexed pages as Markdown when the request
  // asks for it. Registered first, so it converts the page after it was translated.
  app.use('*', async (c: AppContext, next) => {
    await next();
    if (c.req.method !== 'GET' || !INDEXABLE.has(c.req.path)) return;
    c.res.headers.append('Vary', 'Accept');
    if (c.res.status !== 200 || !wantsMarkdown(c.req.header('Accept'))) return;
    if (!(c.res.headers.get('Content-Type') ?? '').startsWith('text/html')) return;
    const markdown = toMarkdown(await c.res.text());
    const headers = new Headers(c.res.headers);
    headers.delete('Content-Length');
    headers.set('Content-Type', 'text/markdown; charset=utf-8');
    headers.set('X-Markdown-Tokens', String(tokenEstimate(markdown)));
    headers.set('Content-Signal', CONTENT_SIGNAL);
    c.res = new Response(markdown, { status: 200, headers });
  });

  // Language (docs/DESIGN.md "Languages"): ?lang= (remembered in a cookie), then, signed in, the
  // 2earl account's language (shared by every 2earl app), then the cookie, then the browser's.
  // Pages are written in English and translated after the route rendered them.
  app.use('*', async (c: AppContext, next) => {
    c.set('now', now());
    const session = await currentSession(
      c.env,
      c.get('now'),
      readCookie(c.req.header('Cookie'), SESSION_COOKIE),
    );
    c.set('session', session);
    const chosen = c.req.query('lang');
    const remembered = readCookie(c.req.header('Cookie'), LOCALE_COOKIE);
    const reading = c.req.method === 'GET' || c.req.method === 'HEAD';
    const account =
      session && reading && !isLocale(chosen)
        ? await readAccountLocale(c.env.AUTH_SERVER, session.uid)
        : null;
    // 2earl's owner and admins see the way to /admin on every page (docs/DESIGN.md §8b). Files
    // (a path with an extension) have no header to show it in.
    const forPerson = !/\.[a-z0-9]+$/.test(c.req.path) && !c.req.path.startsWith(`${API_BASE}/`);
    const role = session && forPerson ? await adminRole(c.env, session.uid) : null;
    c.set('admin', role);
    const waiting = role && reading ? await waitingCounts(c.env.DB) : null;
    const locale = pickLocale({
      query: chosen,
      account,
      cookie: remembered,
      acceptLanguage: c.req.header('Accept-Language'),
    });
    c.set('locale', locale);
    if (session && isLocale(chosen) && c.req.method === 'GET') {
      c.executionCtx.waitUntil(saveAccountLocale(c.env.AUTH_SERVER, session.uid, chosen));
    }
    await withLocale(
      {
        locale,
        url: new URL(c.req.url),
        admin: role ? { waiting: (waiting?.review ?? 0) + (waiting?.messages ?? 0) } : null,
      },
      () => next(),
    );
    const keep = isLocale(chosen) ? chosen : account && account !== remembered ? account : null;
    if (keep && c.req.method === 'GET') {
      setCookie(c, LOCALE_COOKIE, keep, LOCALE_COOKIE_MAX_AGE);
    }
    if (!CRAWLER_FILES.has(c.req.path) && !PUBLIC_MEDIA.has(c.req.path)) {
      c.header('Content-Language', locale);
      c.header('Vary', 'Accept-Language, Cookie', { append: true });
    }
    if (locale === DEFAULT_LOCALE) return;
    if (!(c.res.headers.get('Content-Type') ?? '').startsWith('text/html')) return;
    const page = await c.res.text();
    const headers = new Headers(c.res.headers);
    headers.delete('Content-Length');
    c.res = new Response(localizeHtml(page, locale), { status: c.res.status, headers });
  });

  app.use('*', async (c: AppContext, next) => {
    // `now` and `session` are set by the language step above.
    // State changes only from our own pages.
    // The API authenticates with a bearer token, never a cookie, so it takes requests from
    // anywhere (docs/DESIGN.md §6b); every other form must come from our own pages.
    if (c.req.method === 'POST' && !c.req.path.startsWith(`${API_BASE}/`) && !isSameOrigin(c)) {
      return html(
        c,
        pages.problem(
          { signedIn: false },
          'Not allowed',
          'This form must be sent from promptshare.cc.',
        ),
        403,
      );
    }
    await next();
    // Responses from the assets binding have immutable headers.
    c.res = new Response(c.res.body, c.res);
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) c.res.headers.set(name, value);
    // Also for HEAD and for "not modified" (304): crawlers ask both ways, and a `noindex` on
    // either would contradict the page itself.
    if (
      (c.req.method === 'GET' || c.req.method === 'HEAD') &&
      c.res.status < 400 &&
      (INDEXABLE.has(c.req.path) ||
        CRAWLER_FILES.has(c.req.path) ||
        PUBLIC_MEDIA.has(c.req.path) ||
        c.get('indexable'))
    ) {
      c.res.headers.delete('X-Robots-Tag');
      // Public pages may load Google Tag Manager once the visitor allows it (DESIGN §9f).
      if ((c.res.headers.get('Content-Type') ?? '').startsWith('text/html')) {
        c.res.headers.set('Content-Security-Policy', ANALYTICS_CSP);
      }
    }
    // Where an agent finds the machine-readable descriptions (RFC 8288, RFC 9727 §3).
    if ((c.req.method === 'GET' || c.req.method === 'HEAD') && INDEXABLE.has(c.req.path)) {
      c.res.headers.set('Link', DISCOVERY_LINKS);
    }
    // Other sites show the preview picture and icons beside a link to us, and crawlers fetch
    // discovery files from outside this origin.
    if (
      PUBLIC_MEDIA.has(c.req.path) ||
      CRAWLER_FILES.has(c.req.path) ||
      c.req.path.startsWith(`${API_BASE}/`)
    ) {
      c.res.headers.set('Cross-Origin-Resource-Policy', 'cross-origin');
    }
    if (!c.res.headers.has('Cache-Control')) c.res.headers.set('Cache-Control', 'no-store');
  });

  const viewer = (c: AppContext) => ({ signedIn: c.get('session') !== null });

  /** Pages that need a signed-in user: the uid, or a redirect to sign in. */
  const requireUser = (c: AppContext): string | Response => {
    const session = c.get('session');
    if (session) return session.uid;
    return c.redirect(`/signin?return=${encodeURIComponent(c.req.path)}`, 302);
  };

  // ---- Public pages ---------------------------------------------------------------------------

  app.get('/', (c) => html(c, pages.home(c.env.MCP_ADDRESS, viewer(c))));
  app.get('/connect', (c) => html(c, pages.connect(c.env.MCP_ADDRESS, viewer(c))));
  app.get('/compare', (c) => html(c, pages.compare(viewer(c))));
  // The REST API (DESIGN §6b): its guide and OpenAPI document are public; calls need a token.
  app.get('/api', (c) => html(c, pages.apiDocs(c.env.SITE_ORIGIN, viewer(c))));
  app.get(`${API_BASE}/openapi.json`, (c) =>
    c.json(openApiDocument(c.env.SITE_ORIGIN), 200, {
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=3600',
    }),
  );
  app.route(API_BASE, createApi());

  app.get('/connect/:assistant', (c) => {
    const guide = pages.ASSISTANT_GUIDES.find((g) => g.slug === c.req.param('assistant'));
    if (!guide) return notFound(c);
    return html(c, pages.assistantGuide(guide, c.env.MCP_ADDRESS, viewer(c)));
  });

  app.get('/oauth/client.json', (c) => {
    const response = c.json(clientMetadata(c.env));
    response.headers.set('Cache-Control', 'public, max-age=300');
    return response;
  });

  // For agents that look for an API (RFC 9727; docs/DESIGN.md §9c). Public facts, readable
  // from any origin.
  const addresses = (c: AppContext) => ({
    site: c.env.SITE_ORIGIN,
    mcp: c.env.MCP_ADDRESS,
    authorizationServer: c.env.AUTHORIZATION_SERVER,
  });
  const publicJson = (body: unknown, type: string) =>
    new Response(JSON.stringify(body), {
      headers: {
        'Content-Type': type,
        'Cache-Control': 'public, max-age=300',
        'Access-Control-Allow-Origin': '*',
      },
    });
  app.get('/.well-known/api-catalog', (c) => publicJson(apiCatalog(addresses(c)), CATALOG_TYPE));
  app.get('/openapi.json', (c) => publicJson(openApi(addresses(c)), 'application/openapi+json'));
  // Login's discovery documents, unchanged, for agents that look for them on this host (owner,
  // 2026-12-05). They name login.2earl.com as issuer: this site issues no tokens. RFC 8414 §3.3
  // tells clients to discard metadata whose issuer isn't the host they asked, so standard clients
  // ignore these copies and use login's own; see docs/DESIGN.md §9c.
  for (const path of [
    '/.well-known/oauth-authorization-server',
    '/.well-known/openid-configuration',
  ]) {
    app.get(path, async (c) => {
      const login = c.env.AUTH_SERVER as unknown as { fetch(request: Request): Promise<Response> };
      const upstream = await login
        .fetch(new Request(`${c.env.AUTHORIZATION_SERVER}${path}`))
        .catch(() => null);
      if (!upstream?.ok) return c.json({ error: 'temporarily_unavailable' }, 503);
      return publicJson(await upstream.json(), 'application/json');
    });
  }
  app.get('/.well-known/agent-skills/index.json', async (c) =>
    publicJson(await skillsIndex(c.env.MCP_ADDRESS, c.env.SITE_ORIGIN), 'application/json'),
  );
  app.get(
    `/.well-known/agent-skills/${SKILL_NAME}/SKILL.md`,
    (c) =>
      new Response(skillMd(c.env.MCP_ADDRESS, c.env.SITE_ORIGIN), {
        headers: {
          'Content-Type': 'text/markdown; charset=utf-8',
          'Cache-Control': 'public, max-age=300',
          'Access-Control-Allow-Origin': '*',
        },
      }),
  );
  app.get('/.well-known/mcp/server-card.json', (c) =>
    publicJson(serverCard(addresses(c)), 'application/json'),
  );
  app.get('/.well-known/oauth-protected-resource', (c) =>
    publicJson(protectedResource(addresses(c)), 'application/json'),
  );
  app.get(
    '/auth.md',
    (c) =>
      new Response(authMd(addresses(c)), {
        headers: {
          'Content-Type': 'text/markdown; charset=utf-8',
          'Cache-Control': 'public, max-age=300',
          'Access-Control-Allow-Origin': '*',
        },
      }),
  );

  // ---- Sign-in ----------------------------------------------------------------------------------

  app.get('/signin', async (c) => {
    if (!(await underRateLimit(c, 'signin'))) {
      return html(
        c,
        pages.problem(viewer(c), 'Too many attempts', 'Wait a minute and try again.'),
        429,
      );
    }
    const returnTo = safeReturnTo(c.req.query('return'));
    const secondFactor = c.req.query('admin') === '1';
    if (c.get('session') && !secondFactor) return c.redirect(returnTo ?? '/prompts', 302);
    const { cookieValue, location } = await startSignIn(c.env, c.get('now'), returnTo, {
      secondFactor,
    });
    setCookie(c, SIGNIN_COOKIE, cookieValue, SIGNIN_TTL_SECONDS);
    return c.redirect(location, 302);
  });

  app.get('/callback', async (c) => {
    setCookie(c, SIGNIN_COOKIE, '', 0);
    if (c.req.query('error')) {
      return html(
        c,
        pages.problem(viewer(c), 'Not signed in', 'Sign-in was cancelled or not allowed.'),
        400,
      );
    }
    try {
      const { uid, aal2At, returnTo } = await finishSignIn(c.env, c.get('now'), {
        cookieValue: readCookie(c.req.header('Cookie'), SIGNIN_COOKIE),
        state: c.req.query('state') ?? null,
        code: c.req.query('code') ?? null,
        iss: c.req.query('iss') ?? null,
      });
      // A new sign-in replaces the old session (e.g. signing in again for moderation).
      const previous = c.get('session');
      if (previous) await endWebSession(c.env, previous);
      const cookieValue = await createWebSession(c.env, c.get('now'), uid, aal2At);
      setCookie(c, SESSION_COOKIE, cookieValue, SESSION_ABSOLUTE_SECONDS);
      const next = safeReturnTo(returnTo) ?? '/prompts';
      // Asked once (and again if the wording changes): explicit consent for sensitive data.
      if (needsAsking(await sensitiveConsent(c.env.DB, uid))) {
        return c.redirect(`/consent?return=${encodeURIComponent(next)}`, 302);
      }
      return c.redirect(next, 302);
    } catch (error) {
      if (!(error instanceof SignInError)) throw error;
      console.error('sign-in failed', error.message);
      return html(
        c,
        pages.problem(viewer(c), 'Not signed in', 'Sign-in didn’t complete. Start again.'),
        400,
      );
    }
  });

  // Ends this site's session, then login's sign-out screen: only Prompt Share, every 2earl app in
  // this browser, or everywhere (login DESIGN §4.11). It comes back to the home page.
  app.post('/signout', async (c) => {
    const session = c.get('session');
    if (session) await endWebSession(c.env, session);
    setCookie(c, SESSION_COOKIE, '', 0);
    if (!session) return c.redirect('/', 303);
    return c.redirect(
      loginSignOutUrl(c.env.AUTHORIZATION_SERVER, clientId(c.env), `${c.env.SITE_ORIGIN}/`),
      303,
    );
  });

  app.get('/account', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    return html(
      c,
      pages.accountPage(
        await handleOf(c.env.DB, uid),
        await decisionsAbout(c.env.DB, uid),
        await sensitiveConsent(c.env.DB, uid),
        await accountOverview(c.env.DB, uid, c.get('now')),
      ),
    );
  });

  // ---- Prompts ----------------------------------------------------------------------------------

  const emptyForm = { title: '', description: '', body: '', tags: '', models: '' };

  /** A visibility from a form; private when missing or unknown. */
  const visibilityFrom = (value: unknown): Visibility => (isVisibility(value) ? value : 'private');

  async function readPromptForm(c: AppContext) {
    const form = await c.req.parseBody();
    return {
      title: text(form.title),
      description: text(form.description),
      body: text(form.body),
      tags: text(form.tags),
      models: text(form.models),
      visibility: visibilityFrom(form.visibility),
    };
  }

  app.get('/prompts', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const query = c.req.query('q') ?? '';
    return html(
      c,
      pages.promptList(
        await searchPrompts(c.env.DB, uid, { query, scope: 'mine' }, searchDeps(c.env)),
        query,
      ),
    );
  });

  app.get('/prompts/new', (c) => {
    const uid = requireUser(c);
    return typeof uid === 'string'
      ? html(c, pages.promptEditor({ kind: 'new' }, emptyForm, null))
      : uid;
  });

  app.post('/prompts', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const form = await readPromptForm(c);
    try {
      const prompt = await savePrompt(c.env.DB, uid, c.get('now'), {
        ...form,
        tags: list(form.tags),
        models: list(form.models),
      });
      // A public choice goes through the preview (D7): saved private until it is confirmed.
      return c.redirect(
        form.visibility === 'private'
          ? `/prompts/${prompt.id}`
          : `/prompts/${prompt.id}/publish?to=${form.visibility}`,
        303,
      );
    } catch (error) {
      if (!(error instanceof PromptError)) throw error;
      return html(c, pages.promptEditor({ kind: 'new' }, form, error.message), 400);
    }
  });

  /** One of the user's own prompts. The website shows only your own (public ones by others: C2). */
  async function ownPrompt(c: AppContext, uid: string) {
    const prompt = await getPrompt(c.env.DB, uid, c.req.param('id') ?? '');
    return prompt?.mine ? prompt : null;
  }

  const notFound = (c: AppContext, what = 'page') =>
    html(
      c,
      pages.problem(viewer(c), 'Not found', `There is no such ${what}, or you can’t see it.`),
      404,
    );

  /** The author's page of one prompt, with its share section. */
  async function editorPage(
    c: AppContext,
    uid: string,
    prompt: Prompt,
    share: { error: string | null; sharedWith: string | null } = { error: null, sharedWith: null },
  ) {
    return pages.promptEditor(
      { kind: 'edit', prompt },
      { ...prompt, tags: prompt.tags.join(', '), models: prompt.models.join(', ') },
      null,
      { shares: await listShares(c.env.DB, uid, prompt.id), ...share },
      (await listPromptVersions(c.env.DB, uid, prompt.id))?.length ?? 0,
    );
  }

  // Earlier versions (DESIGN §4.3): only the owner sees or restores them.
  app.get('/prompts/:id/versions', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const prompt = await ownPrompt(c, uid);
    if (!prompt) return notFound(c, 'prompt');
    return html(
      c,
      pages.promptVersionsPage(prompt, (await promptVersions(c.env.DB, uid, prompt.id)) ?? []),
    );
  });

  app.post('/prompts/:id/versions/:version/restore', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const id = c.req.param('id');
    const version = c.req.param('version');
    if (!(await restorePromptVersion(c.env.DB, uid, c.get('now'), id, version)))
      return notFound(c, 'prompt');
    return c.redirect(`/prompts/${id}`, 303);
  });

  app.get('/prompts/:id', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const prompt = await ownPrompt(c, uid);
    if (!prompt) return notFound(c, 'prompt');
    return html(c, await editorPage(c, uid, prompt));
  });

  // Sharing with people (DESIGN §4.1): only here, never through an assistant (D7).
  app.post('/prompts/:id/shares', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const prompt = await ownPrompt(c, uid);
    if (!prompt) return notFound(c, 'prompt');
    const email = text((await c.req.parseBody()).email);
    try {
      const share = await sharePrompt(c.env, uid, c.get('now'), prompt.id, email);
      if (!share) return notFound(c, 'prompt');
      const fresh = (await ownPrompt(c, uid)) ?? prompt;
      return html(c, await editorPage(c, uid, fresh, { error: null, sharedWith: share.email }));
    } catch (error) {
      if (!(error instanceof ShareError)) throw error;
      return html(
        c,
        await editorPage(c, uid, prompt, { error: error.message, sharedWith: null }),
        400,
      );
    }
  });

  app.post('/prompts/:id/shares/:share/remove', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const id = c.req.param('id');
    if (!(await unsharePrompt(c.env.DB, uid, c.get('now'), id, c.req.param('share'))))
      return notFound(c, 'share');
    return c.redirect(`/prompts/${id}`, 303);
  });

  app.get('/shared', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const query = c.req.query('q') ?? '';
    return html(
      c,
      pages.sharedList(
        await searchPrompts(c.env.DB, uid, { query, scope: 'shared' }, searchDeps(c.env)),
        query,
      ),
    );
  });

  app.post('/p/:id/dismiss', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    if (!(await dismissShare(c.env.DB, uid, c.req.param('id')))) return notFound(c, 'prompt');
    return c.redirect('/shared', 303);
  });

  app.post('/prompts/:id', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const prompt = await ownPrompt(c, uid);
    if (!prompt) return notFound(c, 'prompt');
    const form = await readPromptForm(c);
    try {
      await updatePrompt(c.env.DB, uid, c.get('now'), prompt.id, {
        ...form,
        tags: list(form.tags),
        models: list(form.models),
      });
      return c.redirect(`/prompts/${prompt.id}`, 303);
    } catch (error) {
      if (!(error instanceof PromptError)) throw error;
      return html(c, pages.promptEditor({ kind: 'edit', prompt }, form, error.message), 400);
    }
  });

  // Who can see it (DESIGN §4.5): private at once; a public choice through the preview (D7).
  app.post('/prompts/:id/visibility', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const prompt = await ownPrompt(c, uid);
    if (!prompt) return notFound(c, 'prompt');
    const to = visibilityFrom((await c.req.parseBody()).visibility);
    if (to === prompt.visibility) return c.redirect(`/prompts/${prompt.id}`, 303);
    if (to !== 'private') return c.redirect(`/prompts/${prompt.id}/publish?to=${to}`, 303);
    await unpublishPrompt(c.env.DB, uid, c.get('now'), prompt.id);
    await audit(c.env.DB, c.get('now'), 'prompt.unpublished', {
      actorUserId: uid,
      clientId: WEBSITE_CLIENT,
      detail: { prompt: prompt.id },
    });
    return c.redirect(`/prompts/${prompt.id}`, 303);
  });

  app.post('/prompts/:id/unpublish', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    if (!(await unpublishPrompt(c.env.DB, uid, c.get('now'), c.req.param('id'))))
      return notFound(c, 'prompt');
    return c.redirect(`/prompts/${c.req.param('id')}`, 303);
  });

  app.get('/prompts/:id/delete', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const prompt = await ownPrompt(c, uid);
    if (!prompt) return notFound(c, 'prompt');
    return html(
      c,
      pages.confirmDelete(
        'prompt',
        prompt.title,
        `/prompts/${prompt.id}/delete`,
        `/prompts/${prompt.id}`,
        'Copies other people made stay theirs.',
      ),
    );
  });

  app.post('/prompts/:id/delete', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    if (!(await deletePrompt(c.env.DB, uid, c.req.param('id')))) return notFound(c, 'prompt');
    return c.redirect('/prompts', 303);
  });

  // ---- Shared sessions ------------------------------------------------------------------------

  app.get('/sessions', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    return html(c, pages.sessionList(await listSessions(c.env.DB, uid), null));
  });

  app.post('/sessions', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const form = await c.req.parseBody();
    try {
      const session = await createSession(c.env.DB, uid, c.get('now'), text(form.title));
      return c.redirect(`/sessions/${session.id}`, 303);
    } catch (error) {
      if (!(error instanceof SessionError)) throw error;
      return html(c, pages.sessionList(await listSessions(c.env.DB, uid), error.message), 400);
    }
  });

  async function showSession(
    c: AppContext,
    uid: string,
    error: string | null,
    draft: pages.EntryDraft = {
      text: '',
      label: '',
      kind: 'note',
      replyTo: c.req.query('reply') ?? '',
    },
    newLink: string | null = null,
    briefDraft: string | null = null,
  ) {
    const id = c.req.param('id') ?? '';
    const kindParam = c.req.query('kind');
    const kind = (ENTRY_KINDS as readonly string[]).includes(kindParam ?? '')
      ? (kindParam as EntryKind)
      : undefined;
    const session = await loadSession(c.env.DB, c.env.STATE_ENCRYPTION_KEY, uid, id, {
      before: c.req.query('before'),
      kind,
      // Filtering by kind doesn't show everything new, so it doesn't mark it seen.
      markReadAt: error || kind ? undefined : c.get('now'),
    });
    if (!session) return notFound(c, 'session');
    const members = (await listMembers(c.env.DB, uid, id)) ?? [];
    const invitations = await listInvitations(c.env.DB, uid, c.get('now'), id);
    return html(
      c,
      pages.sessionView(
        { id, ...session, kind, members, invitations },
        error,
        draft,
        newLink,
        briefDraft ?? session.brief?.text ?? '',
      ),
      error ? 400 : 200,
    );
  }

  const entryKind = (value: string): EntryKind =>
    (ENTRY_KINDS as readonly string[]).includes(value) ? (value as EntryKind) : 'note';

  app.post('/sessions/:id/brief', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const form = await c.req.parseBody();
    const body = text(form.brief);
    // The version shown when the form was opened: saving over someone's newer brief is refused,
    // and the page shows their version with the user's text still in the box.
    const basedOn = typeof form.basedOn === 'string' ? form.basedOn.trim() || null : undefined;
    try {
      const brief = await updateBrief(
        c.env.DB,
        c.env.STATE_ENCRYPTION_KEY,
        { uid, clientId: WEBSITE_CLIENT },
        c.get('now'),
        c.req.param('id'),
        body,
        basedOn,
      );
      if (!brief) return notFound(c, 'session');
      return c.redirect(`/sessions/${c.req.param('id')}`, 303);
    } catch (error) {
      if (!(error instanceof SessionError)) throw error;
      const message =
        error instanceof BriefConflict
          ? `Not saved: the brief was changed${error.by} while you were editing. That version is shown above and your text is still in the box. Combine the two and save again.`
          : error.message;
      return showSession(c, uid, message, undefined, null, body);
    }
  });

  app.get('/sessions/:id/brief', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const id = c.req.param('id');
    const versions = await briefHistory(c.env.DB, c.env.STATE_ENCRYPTION_KEY, uid, id);
    const session = versions && (await listSessions(c.env.DB, uid)).find((s) => s.id === id);
    if (!versions || !session) return notFound(c, 'session');
    return html(c, pages.briefHistoryPage(id, session.title, versions));
  });

  app.post('/sessions/:id/rename', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const title = text((await c.req.parseBody()).title);
    try {
      if (!(await renameSession(c.env.DB, uid, c.get('now'), c.req.param('id'), title)))
        return notFound(c, 'session');
      return c.redirect(`/sessions/${c.req.param('id')}`, 303);
    } catch (error) {
      if (!(error instanceof SessionError)) throw error;
      return showSession(c, uid, error.message);
    }
  });

  /** Sharing needs a handle: send the user to choose one, then back. */
  async function requireHandle(
    c: AppContext,
    uid: string,
    returnTo: string,
  ): Promise<Response | null> {
    if (await handleOf(c.env.DB, uid)) return null;
    return c.redirect(`/welcome?return=${encodeURIComponent(returnTo)}`, 303);
  }

  app.get('/sessions/:id', async (c) => {
    const uid = requireUser(c);
    return typeof uid === 'string' ? showSession(c, uid, null) : uid;
  });

  app.post('/sessions/:id/entries', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const form = await c.req.parseBody();
    const draft = {
      text: text(form.text),
      label: text(form.label),
      kind: entryKind(text(form.kind)),
      replyTo: text(form.replyTo),
      assignee: text(form.assignee),
    };
    try {
      const entry = await saveToSession(
        c.env.DB,
        c.env.STATE_ENCRYPTION_KEY,
        { uid, clientId: WEBSITE_CLIENT },
        c.get('now'),
        c.req.param('id'),
        draft.text,
        draft.label,
        {
          kind: draft.kind,
          replyTo: draft.replyTo,
          assignee: draft.kind === 'task' ? draft.assignee : undefined,
        },
      );
      if (!entry) return notFound(c, 'session');
      return c.redirect(`/sessions/${c.req.param('id')}`, 303);
    } catch (error) {
      if (!(error instanceof SessionError)) throw error;
      return showSession(c, uid, error.message, draft);
    }
  });

  app.post('/sessions/:id/entries/:entry/task', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const status = text((await c.req.parseBody()).status) === 'done' ? 'done' : 'open';
    try {
      if (
        !(await updateTask(c.env.DB, uid, c.get('now'), c.req.param('id'), c.req.param('entry'), {
          status,
        }))
      )
        return notFound(c, 'task');
    } catch (error) {
      if (!(error instanceof SessionError)) throw error;
      return showSession(c, uid, error.message);
    }
    return c.redirect(`/sessions/${c.req.param('id')}#entry-${c.req.param('entry')}`, 303);
  });

  app.get('/sessions/:id/search', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const id = c.req.param('id');
    const query = c.req.query('q') ?? '';
    try {
      const result = await searchSession(
        c.env.DB,
        c.env.STATE_ENCRYPTION_KEY,
        uid,
        id,
        query,
        c.req.query('before'),
      );
      const session = result && (await listSessions(c.env.DB, uid)).find((s) => s.id === id);
      if (!result || !session) return notFound(c, 'session');
      return html(c, pages.sessionSearch(id, session.title, query, result));
    } catch (error) {
      if (!(error instanceof SessionError)) throw error;
      return showSession(c, uid, error.message);
    }
  });

  // Markdown, in parts of at most 512 KB, so each request stays within the CPU limit.
  app.get('/sessions/:id/export', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const id = c.req.param('id');
    const asked = c.req.query('part');
    const part = asked ? Number.parseInt(asked, 10) : 1;
    const result = await exportSession(
      c.env.DB,
      c.env.STATE_ENCRYPTION_KEY,
      uid,
      id,
      part,
      c.get('now'),
    );
    if (!result) return notFound(c, 'session');
    if (!asked && result.parts > 1)
      return html(c, pages.exportParts(id, result.title, result.parts));
    const slug =
      result.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 60) || 'session';
    return new Response(result.markdown, {
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        'Content-Disposition': `attachment; filename="${slug}${result.parts > 1 ? `-part-${String(result.part)}` : ''}.md"`,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  });

  app.post('/sessions/:id/entries/:entry/delete', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    if (!(await deleteEntry(c.env.DB, uid, c.req.param('id'), c.req.param('entry'))))
      return notFound(c, 'entry');
    return c.redirect(`/sessions/${c.req.param('id')}`, 303);
  });

  app.get('/sessions/:id/delete', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const session = (await listSessions(c.env.DB, uid)).find(
      (s) => s.id === c.req.param('id') && s.role === 'owner',
    );
    if (!session) return notFound(c, 'session');
    return html(
      c,
      pages.confirmDelete(
        'session',
        session.title,
        `/sessions/${session.id}/delete`,
        `/sessions/${session.id}`,
        'Every entry is deleted, for every member.',
      ),
    );
  });

  app.post('/sessions/:id/delete', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    if (!(await deleteSession(c.env.DB, uid, c.req.param('id')))) return notFound(c, 'session');
    return c.redirect('/sessions', 303);
  });

  // ---- Members and invitations (website only: DESIGN D7) ------------------------------------

  app.post('/sessions/:id/invitations', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const id = c.req.param('id');
    const needsHandle = await requireHandle(c, uid, `/sessions/${id}`);
    if (needsHandle) return needsHandle;
    const role = (await c.req.parseBody()).role === 'viewer' ? 'viewer' : 'editor';
    try {
      const created = await createInvitation(
        c.env.DB,
        c.env.SESSION_PEPPER,
        uid,
        c.get('now'),
        id,
        role,
      );
      if (!created) return notFound(c, 'session');
      return await showSession(
        c,
        uid,
        null,
        undefined,
        `${c.env.SITE_ORIGIN}/join/${created.token}`,
      );
    } catch (error) {
      if (!(error instanceof SessionError)) throw error;
      return showSession(c, uid, error.message);
    }
  });

  app.post('/sessions/:id/invitations/:invitation/revoke', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    if (!(await revokeInvitation(c.env.DB, uid, c.req.param('id'), c.req.param('invitation')))) {
      return notFound(c, 'invitation');
    }
    return c.redirect(`/sessions/${c.req.param('id')}`, 303);
  });

  app.post('/sessions/:id/members/:member/remove', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    if (!(await removeMember(c.env.DB, uid, c.req.param('id'), c.req.param('member')))) {
      return notFound(c, 'member');
    }
    return c.redirect(`/sessions/${c.req.param('id')}`, 303);
  });

  app.post('/sessions/:id/leave', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    if (!(await removeMember(c.env.DB, uid, c.req.param('id'), uid))) return notFound(c, 'session');
    return c.redirect('/sessions', 303);
  });

  app.get('/join/:token', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const token = c.req.param('token');
    const needsHandle = await requireHandle(c, uid, `/join/${token}`);
    if (needsHandle) return needsHandle;
    const invitation = await previewInvitation(
      c.env.DB,
      c.env.SESSION_PEPPER,
      uid,
      c.get('now'),
      token,
    );
    if (!invitation) {
      return html(
        c,
        pages.problem(
          viewer(c),
          'Link not valid',
          'This invitation link was used, revoked or has expired. Ask for a new one.',
        ),
        404,
      );
    }
    return html(c, pages.joinPage(invitation, token));
  });

  app.post('/join/:token', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const token = c.req.param('token');
    const needsHandle = await requireHandle(c, uid, `/join/${token}`);
    if (needsHandle) return needsHandle;
    const sessionId = await acceptInvitation(
      c.env.DB,
      c.env.SESSION_PEPPER,
      uid,
      c.get('now'),
      token,
    );
    if (!sessionId) {
      return html(
        c,
        pages.problem(
          viewer(c),
          'Link not valid',
          'This invitation link was used, revoked or has expired.',
        ),
        404,
      );
    }
    return c.redirect(`/sessions/${sessionId}`, 303);
  });

  // ---- Handle, explore, publishing --------------------------------------------------------------

  app.get('/welcome', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const current = await handleOf(c.env.DB, uid);
    return html(
      c,
      pages.handlePage(current, current ?? '', null, safeReturnTo(c.req.query('return'))),
    );
  });

  app.post('/welcome', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const returnTo = safeReturnTo(c.req.query('return'));
    const value = text((await c.req.parseBody()).handle);
    try {
      await setHandle(c.env.DB, uid, c.get('now'), value);
      return c.redirect(returnTo ?? '/account', 303);
    } catch (error) {
      if (!(error instanceof ProfileError)) throw error;
      return html(
        c,
        pages.handlePage(await handleOf(c.env.DB, uid), value, error.message, returnTo),
        400,
      );
    }
  });

  // Signed in: everything public. Signed out: only what is public on the web (DESIGN §4.5).
  /**
   * Search by meaning for someone not signed in, within the per-network form limit: each search
   * asks Workers AI, which costs. Over it, words only.
   */
  const anonymousMeaning = async (c: AppContext, query: string) =>
    query.trim() && (await underRateLimit(c, 'search')) ? searchDeps(c.env) : null;

  app.get('/explore', async (c) => {
    const uid = c.get('session')?.uid;
    const query = c.req.query('q') ?? '';
    const prompts = uid
      ? await searchPrompts(c.env.DB, uid, { query, scope: 'public' }, searchDeps(c.env))
      : await searchWebPrompts(c.env.DB, query, await anonymousMeaning(c, query));
    if (!uid && !query && prompts.length) c.set('indexable', true);
    return html(c, pages.explore({ prompts }, query, viewer(c)));
  });

  app.get('/explore/skills', async (c) => {
    const uid = c.get('session')?.uid;
    const query = c.req.query('q') ?? '';
    const skills = uid
      ? await searchSkills(c.env.DB, uid, { query, scope: 'public' }, searchDeps(c.env))
      : await searchWebSkills(c.env.DB, query, await anonymousMeaning(c, query));
    if (!uid && !query && skills.length) c.set('indexable', true);
    return html(c, pages.explore({ skills }, query, viewer(c)));
  });

  /**
   * A prompt someone can see. Signed out, only one public on the web; anything else asks to sign
   * in, so the answer never tells whether a private prompt exists. Prompts on the web may be
   * indexed.
   */
  app.get('/p/:id', async (c) => {
    const session = c.get('session');
    const prompt = session
      ? await getPrompt(c.env.DB, session.uid, c.req.param('id'))
      : await getWebPrompt(c.env.DB, c.req.param('id'));
    if (!prompt) {
      const uid = requireUser(c);
      return typeof uid === 'string' ? notFound(c, 'prompt') : uid;
    }
    if (prompt.visibility === 'web') c.set('indexable', true);
    return html(c, pages.publicPrompt(prompt, c.env.SITE_ORIGIN, viewer(c)));
  });

  app.post('/p/:id/copy', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    try {
      const copy = await copyPrompt(c.env.DB, uid, c.get('now'), c.req.param('id'));
      if (!copy) return notFound(c, 'prompt');
      return c.redirect(`/prompts/${copy.id}`, 303);
    } catch (error) {
      if (!(error instanceof PromptError)) throw error;
      return html(c, pages.problem(viewer(c), 'Not copied', error.message), 400);
    }
  });

  /** Whether Claude evaluates what is published now: the preview says so. */
  async function evaluated(c: AppContext): Promise<boolean> {
    const settings = await evaluationSettings(c.env);
    return settings.ready && !settings.paused;
  }

  app.get('/prompts/:id/publish', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const prompt = await ownPrompt(c, uid);
    if (!prompt) return notFound(c, 'prompt');
    const to = c.req.query('to');
    const audience = isAudience(to) ? to : 'users';
    const handle = await handleOf(c.env.DB, uid);
    if (!handle)
      return c.redirect(
        `/welcome?return=${encodeURIComponent(`/prompts/${prompt.id}/publish?to=${audience}`)}`,
        303,
      );
    return html(c, pages.publishPreview(prompt, handle, audience, await evaluated(c)));
  });

  app.post('/prompts/:id/publish', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const to = (await c.req.parseBody()).to;
    if (!isAudience(to)) return notFound(c, 'prompt');
    try {
      const prompt = await publishPrompt(c.env.DB, uid, c.get('now'), c.req.param('id'), to);
      if (!prompt) return notFound(c, 'prompt');
      await audit(c.env.DB, c.get('now'), 'prompt.published', {
        actorUserId: uid,
        clientId: WEBSITE_CLIENT,
        detail: { prompt: prompt.id, to },
      });
      return c.redirect(`/p/${prompt.id}`, 303);
    } catch (error) {
      if (!(error instanceof PromptError)) throw error;
      return html(c, pages.problem(viewer(c), 'Not made public', error.message), 400);
    }
  });

  // ---- API tokens (DESIGN §6b) ---------------------------------------------------------------

  app.get('/account/tokens', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const now = c.get('now');
    return html(
      c,
      pages.tokensPage(await listTokens(c.env.DB, uid, now), { site: c.env.SITE_ORIGIN, now }),
    );
  });

  app.post('/account/tokens', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const body = await c.req.parseBody({ all: true });
    const scopes = ([] as unknown[]).concat(body.scopes ?? []).filter((s) => typeof s === 'string');
    const form = {
      name: text(body.name),
      scopes: scopes,
      days: Number(text(body.days)),
    };
    try {
      const { token, record } = await createToken(c.env, uid, c.get('now'), form);
      return html(
        c,
        pages.tokensPage(await listTokens(c.env.DB, uid, c.get('now')), {
          created: { id: record.id, token, name: record.name },
          site: c.env.SITE_ORIGIN,
          now: c.get('now'),
        }),
      );
    } catch (error) {
      if (!(error instanceof TokenError)) throw error;
      return html(
        c,
        pages.tokensPage(await listTokens(c.env.DB, uid, c.get('now')), {
          error: error.message,
          form,
          site: c.env.SITE_ORIGIN,
          now: c.get('now'),
        }),
        400,
      );
    }
  });

  app.post('/account/tokens/:id/revoke', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    if (!(await revokeToken(c.env.DB, uid, c.get('now'), c.req.param('id'))))
      return notFound(c, 'token');
    return c.redirect('/account/tokens', 303);
  });

  // ---- Skills (DESIGN §4b) ------------------------------------------------------------------

  const emptySkill = { name: '', description: '', body: '', tags: '' };

  async function readSkillForm(c: AppContext) {
    const form = await c.req.parseBody();
    return {
      name: text(form.name),
      description: text(form.description),
      body: text(form.body),
      tags: text(form.tags),
      visibility: visibilityFrom(form.visibility),
    };
  }

  async function ownSkill(c: AppContext, uid: string) {
    const skill = await getSkill(c.env.DB, uid, c.req.param('id') ?? '');
    return skill?.mine ? skill : null;
  }

  async function skillEditorPage(
    c: AppContext,
    uid: string,
    skill: Skill,
    share: { error: string | null; sharedWith: string | null } = { error: null, sharedWith: null },
  ) {
    return pages.skillEditor(
      { kind: 'edit', skill },
      { ...skill, tags: skill.tags.join(', ') },
      null,
      { shares: await listShares(c.env.DB, uid, skill.id, 'skill'), ...share },
      (await skillVersions(c.env.DB, uid, skill.id))?.length ?? 0,
    );
  }

  app.get('/skills', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const query = c.req.query('q') ?? '';
    return html(
      c,
      pages.skillList(
        await searchSkills(c.env.DB, uid, { query, scope: 'mine' }, searchDeps(c.env)),
        query,
      ),
    );
  });

  app.get('/skills/shared', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const query = c.req.query('q') ?? '';
    return html(
      c,
      pages.sharedSkillList(
        await searchSkills(c.env.DB, uid, { query, scope: 'shared' }, searchDeps(c.env)),
        query,
      ),
    );
  });

  app.get('/skills/new', (c) => {
    const uid = requireUser(c);
    return typeof uid === 'string'
      ? html(c, pages.skillEditor({ kind: 'new' }, emptySkill, null))
      : uid;
  });

  app.post('/skills', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const form = await readSkillForm(c);
    try {
      const skill = await saveSkill(c.env.DB, uid, c.get('now'), {
        ...form,
        tags: list(form.tags),
      });
      await audit(c.env.DB, c.get('now'), 'skill.created', {
        actorUserId: uid,
        clientId: WEBSITE_CLIENT,
        detail: { skill: skill.id },
      });
      return c.redirect(
        form.visibility === 'private'
          ? `/skills/${skill.id}`
          : `/skills/${skill.id}/publish?to=${form.visibility}`,
        303,
      );
    } catch (error) {
      if (!(error instanceof PromptError)) throw error;
      return html(c, pages.skillEditor({ kind: 'new' }, form, error.message), 400);
    }
  });

  // Earlier versions (DESIGN §4.3, §4b): only the owner sees or restores them.
  app.get('/skills/:id/versions', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const skill = await ownSkill(c, uid);
    if (!skill) return notFound(c, 'skill');
    return html(
      c,
      pages.skillVersionsPage(skill, (await skillVersions(c.env.DB, uid, skill.id)) ?? []),
    );
  });

  app.post('/skills/:id/versions/:version/restore', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const id = c.req.param('id');
    try {
      if (!(await restoreSkillVersion(c.env.DB, uid, c.get('now'), id, c.req.param('version'))))
        return notFound(c, 'skill');
    } catch (error) {
      // A name taken since by another of the owner's skills.
      if (!(error instanceof PromptError)) throw error;
      return html(c, pages.problem(viewer(c), 'Not restored', error.message), 400);
    }
    await audit(c.env.DB, c.get('now'), 'skill.restored', {
      actorUserId: uid,
      clientId: WEBSITE_CLIENT,
      detail: { skill: id, version: c.req.param('version') },
    });
    return c.redirect(`/skills/${id}`, 303);
  });

  app.get('/skills/:id', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const skill = await ownSkill(c, uid);
    if (!skill) return notFound(c, 'skill');
    return html(c, await skillEditorPage(c, uid, skill));
  });

  app.post('/skills/:id', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const skill = await ownSkill(c, uid);
    if (!skill) return notFound(c, 'skill');
    const form = await readSkillForm(c);
    try {
      await updateSkill(c.env.DB, uid, c.get('now'), skill.id, { ...form, tags: list(form.tags) });
      await audit(c.env.DB, c.get('now'), 'skill.updated', {
        actorUserId: uid,
        clientId: WEBSITE_CLIENT,
        detail: { skill: skill.id },
      });
      return c.redirect(`/skills/${skill.id}`, 303);
    } catch (error) {
      if (!(error instanceof SkillError)) throw error;
      return html(
        c,
        pages.skillEditor({ kind: 'edit', skill }, form, error.message, {
          shares: await listShares(c.env.DB, uid, skill.id, 'skill'),
          error: null,
          sharedWith: null,
        }),
        400,
      );
    }
  });

  app.post('/skills/:id/visibility', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const skill = await ownSkill(c, uid);
    if (!skill) return notFound(c, 'skill');
    const to = visibilityFrom((await c.req.parseBody()).visibility);
    if (to === skill.visibility) return c.redirect(`/skills/${skill.id}`, 303);
    if (to !== 'private') return c.redirect(`/skills/${skill.id}/publish?to=${to}`, 303);
    await unpublishSkill(c.env.DB, uid, c.get('now'), skill.id);
    await audit(c.env.DB, c.get('now'), 'skill.unpublished', {
      actorUserId: uid,
      clientId: WEBSITE_CLIENT,
      detail: { skill: skill.id },
    });
    return c.redirect(`/skills/${skill.id}`, 303);
  });

  app.get('/skills/:id/publish', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const skill = await ownSkill(c, uid);
    if (!skill) return notFound(c, 'skill');
    const to = c.req.query('to');
    const audience = isAudience(to) ? to : 'users';
    const handle = await handleOf(c.env.DB, uid);
    if (!handle)
      return c.redirect(
        `/welcome?return=${encodeURIComponent(`/skills/${skill.id}/publish?to=${audience}`)}`,
        303,
      );
    return html(c, pages.skillPublishPreview(skill, handle, audience, await evaluated(c)));
  });

  app.post('/skills/:id/publish', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const to = (await c.req.parseBody()).to;
    if (!isAudience(to)) return notFound(c, 'skill');
    try {
      const skill = await publishSkill(c.env.DB, uid, c.get('now'), c.req.param('id'), to);
      if (!skill) return notFound(c, 'skill');
      await audit(c.env.DB, c.get('now'), 'skill.published', {
        actorUserId: uid,
        clientId: WEBSITE_CLIENT,
        detail: { skill: skill.id, to },
      });
      return c.redirect(`/s/${skill.id}`, 303);
    } catch (error) {
      if (!(error instanceof PromptError)) throw error;
      return html(c, pages.problem(viewer(c), 'Not made public', error.message), 400);
    }
  });

  app.post('/skills/:id/shares', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const skill = await ownSkill(c, uid);
    if (!skill) return notFound(c, 'skill');
    const email = text((await c.req.parseBody()).email);
    try {
      const share = await shareSkill(c.env, uid, c.get('now'), skill.id, email);
      if (!share) return notFound(c, 'skill');
      const fresh = (await ownSkill(c, uid)) ?? skill;
      return html(
        c,
        await skillEditorPage(c, uid, fresh, { error: null, sharedWith: share.email }),
      );
    } catch (error) {
      if (!(error instanceof ShareError)) throw error;
      return html(
        c,
        await skillEditorPage(c, uid, skill, { error: error.message, sharedWith: null }),
        400,
      );
    }
  });

  app.post('/skills/:id/shares/:share/remove', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const id = c.req.param('id');
    if (!(await unsharePrompt(c.env.DB, uid, c.get('now'), id, c.req.param('share'), 'skill')))
      return notFound(c, 'share');
    return c.redirect(`/skills/${id}`, 303);
  });

  app.get('/skills/:id/delete', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const skill = await ownSkill(c, uid);
    if (!skill) return notFound(c, 'skill');
    return html(
      c,
      pages.confirmDelete(
        'skill',
        skill.name,
        `/skills/${skill.id}/delete`,
        `/skills/${skill.id}`,
        'Copies other people made stay theirs.',
      ),
    );
  });

  app.post('/skills/:id/delete', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    if (!(await deleteSkill(c.env.DB, uid, c.req.param('id')))) return notFound(c, 'skill');
    await audit(c.env.DB, c.get('now'), 'skill.deleted', {
      actorUserId: uid,
      clientId: WEBSITE_CLIENT,
      detail: { skill: c.req.param('id') },
    });
    return c.redirect('/skills', 303);
  });

  /** A skill the visitor can see: signed out, only one public on the web (as /p/:id). */
  async function visibleSkill(c: AppContext): Promise<Skill | null> {
    const session = c.get('session');
    return session
      ? getSkill(c.env.DB, session.uid, c.req.param('id') ?? '')
      : getWebSkill(c.env.DB, c.req.param('id') ?? '');
  }

  app.get('/s/:id', async (c) => {
    const skill = await visibleSkill(c);
    if (!skill) {
      const uid = requireUser(c);
      return typeof uid === 'string' ? notFound(c, 'skill') : uid;
    }
    // An agent asking for Markdown gets the SKILL.md itself.
    if (wantsMarkdown(c.req.header('Accept'))) return skillFile(c, skill, 'inline');
    if (skill.visibility === 'web') c.set('indexable', true);
    return html(c, pages.skillView(skill, c.env.SITE_ORIGIN, viewer(c)));
  });

  /** The skill as SKILL.md, as text: never rendered, so its content can't act as a page. */
  function skillFile(c: AppContext, skill: Skill, disposition: 'inline' | 'attachment') {
    return c.body(skillFileText(skill), 200, {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Disposition': `${disposition}; filename="SKILL.md"`,
    });
  }

  app.get('/s/:id/SKILL.md', async (c) => {
    const skill = await visibleSkill(c);
    if (!skill) {
      const uid = requireUser(c);
      return typeof uid === 'string' ? notFound(c, 'skill') : uid;
    }
    return skillFile(c, skill, 'attachment');
  });

  app.post('/s/:id/copy', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    try {
      const copy = await copySkill(c.env.DB, uid, c.get('now'), c.req.param('id'));
      if (!copy) return notFound(c, 'skill');
      await audit(c.env.DB, c.get('now'), 'skill.copied', {
        actorUserId: uid,
        clientId: WEBSITE_CLIENT,
        detail: { skill: copy.id, from: c.req.param('id') },
      });
      return c.redirect(`/skills/${copy.id}`, 303);
    } catch (error) {
      if (!(error instanceof PromptError)) throw error;
      return html(c, pages.problem(viewer(c), 'Not copied', error.message), 400);
    }
  });

  app.post('/s/:id/dismiss', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    if (!(await dismissShare(c.env.DB, uid, c.req.param('id'), 'skill')))
      return notFound(c, 'skill');
    return c.redirect('/skills/shared', 303);
  });

  // ---- Statements of reasons and contesting them ----------------------------------------------

  async function alreadyContested(c: AppContext, uid: string, decisionId: string) {
    const row = await c.env.DB.prepare(
      "SELECT 1 AS yes FROM messages WHERE kind = 'appeal' AND uid = ? AND decision_id = ?",
    )
      .bind(uid, decisionId)
      .first<{ yes: number }>();
    return row !== null;
  }

  app.get('/decisions/:id', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const decision = await decisionAbout(c.env.DB, uid, c.req.param('id'));
    if (!decision) return notFound(c, 'decision');
    return html(c, pages.decisionPage(decision, await alreadyContested(c, uid, decision.id)));
  });

  app.post('/decisions/:id/contest', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const decision = await decisionAbout(c.env.DB, uid, c.req.param('id'));
    if (!decision) return notFound(c, 'decision');
    if (await alreadyContested(c, uid, decision.id))
      return c.redirect(`/decisions/${decision.id}`, 303);
    const body = text((await c.req.parseBody()).body).slice(0, 10_000);
    if (!body.trim()) return html(c, pages.decisionPage(decision, false), 400);
    const message = { kind: 'appeal' as const, name: '', email: '', body };
    const id = await storeMessage(c.env.DB, c.get('now'), {
      ...message,
      uid,
      decisionId: decision.id,
    });
    c.executionCtx.waitUntil(notifyOwner(c.env, c.get('now'), id, message));
    return c.redirect(`/decisions/${decision.id}`, 303);
  });

  registerAdmin(app, notFound);

  // ---- Explicit consent for sensitive data (GDPR Art. 9(2)(a)) ------------------------------

  app.get('/consent', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    return html(
      c,
      pages.consentPage(await sensitiveConsent(c.env.DB, uid), safeReturnTo(c.req.query('return'))),
    );
  });

  app.post('/consent', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const decision = (await c.req.parseBody()).decision;
    if (decision !== 'yes' && decision !== 'no') return html(c, pages.consentPage(null, null), 400);
    await recordSensitiveConsent(c.env.DB, uid, c.get('now'), decision === 'yes');
    return c.redirect(safeReturnTo(c.req.query('return')) ?? '/account', 303);
  });

  // ---- Contact and reports ------------------------------------------------------------------

  // ---- Changelog and feedback board (docs/DESIGN.md §9e) -----------------------------------------

  app.get('/changelog', (c) => html(c, boardPages.changelogPage(viewer(c))));

  const FEEDBACK_NOTICES: Record<string, string> = {
    posted: 'Posted. Your vote is on it already.',
    deleted: 'Your post is deleted.',
  };

  async function board(
    c: AppContext,
    form: FeedbackInput = { title: '', body: '' },
    errors: FeedbackErrors = {},
    status: 200 | 400 | 429 = 200,
  ) {
    const uid = c.get('session')?.uid ?? '';
    const sort = c.req.query('sort') === 'new' ? 'new' : 'top';
    const only = c.req.query('status');
    const filter = isFeedbackStatus(only) ? only : null;
    const [posts, counts] = await Promise.all([
      listFeedback(c.env.DB, uid, { sort, status: filter ?? undefined }, c.get('admin') !== null),
      feedbackCounts(c.env.DB),
    ]);
    return html(
      c,
      boardPages.feedbackBoard(viewer(c), {
        posts,
        sort,
        status: filter,
        counts,
        form,
        errors,
        notice: FEEDBACK_NOTICES[c.req.query('done') ?? ''] ?? null,
      }),
      status,
    );
  }

  app.get('/feedback', (c) => board(c));

  app.post('/feedback', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const raw = await c.req.parseBody();
    const input = { title: text(raw.title), body: text(raw.body) };
    const errors = validateFeedback(input);
    if (Object.keys(errors).length) return board(c, input, errors, 400);
    if (!(await underRateLimit(c, 'feedback'))) {
      return board(c, input, { title: 'Too many posts. Wait a minute and try again.' }, 429);
    }
    try {
      const id = await createFeedback(c.env.DB, uid, c.get('now'), input);
      await audit(c.env.DB, c.get('now'), 'feedback.posted', {
        actorUserId: uid,
        clientId: WEBSITE_CLIENT,
        detail: { feedback: id },
      });
      return c.redirect(`/feedback/${id}?done=posted`, 303);
    } catch (error) {
      if (!(error instanceof FeedbackError)) throw error;
      return board(c, input, { title: error.message }, 400);
    }
  });

  app.get('/feedback/:id', async (c) => {
    const admin = c.get('admin') !== null;
    const post = await getFeedback(c.env.DB, c.get('session')?.uid ?? '', c.req.param('id'), admin);
    if (!post) return notFound(c, 'post');
    const error =
      c.req.query('error') === 'answer'
        ? 'The answer is too long.'
        : c.req.query('error') === 'vote'
          ? 'This post is closed and takes no votes.'
          : null;
    const notice = c.req.query('done') === 'posted' ? (FEEDBACK_NOTICES.posted ?? null) : null;
    return html(c, boardPages.feedbackPostPage(viewer(c), post, admin, error, notice));
  });

  app.post('/feedback/:id/vote', async (c) => {
    const id = c.req.param('id');
    const uid = requireUser(c);
    if (typeof uid !== 'string') return c.redirect(`/signin?return=/feedback/${id}`, 302);
    const back = safeReturnTo(text((await c.req.parseBody()).return)) ?? `/feedback/${id}`;
    try {
      await toggleVote(c.env.DB, uid, id, c.get('now'));
    } catch (error) {
      if (!(error instanceof FeedbackError)) throw error;
      return c.redirect(`/feedback/${encodeURIComponent(id)}?error=vote`, 303);
    }
    return c.redirect(back, 303);
  });

  app.post('/feedback/:id/delete', async (c) => {
    const uid = requireUser(c);
    if (typeof uid !== 'string') return uid;
    const id = c.req.param('id');
    if (!(await deleteFeedback(c.env.DB, uid, id))) return notFound(c, 'post');
    await audit(c.env.DB, c.get('now'), 'feedback.deleted', {
      actorUserId: uid,
      clientId: WEBSITE_CLIENT,
      detail: { feedback: id },
    });
    return c.redirect('/feedback?done=deleted', 303);
  });

  app.get('/contact', (c) =>
    html(c, pages.contactPage(viewer(c), { name: '', email: '', body: '' }, {})),
  );

  app.post('/contact', async (c) => {
    const form = await c.req.parseBody();
    const input = { name: text(form.name), email: text(form.email).trim(), body: text(form.body) };
    const errors = validateContact(input);
    if (Object.keys(errors).length)
      return html(c, pages.contactPage(viewer(c), input, errors), 400);
    if (!(await underRateLimit(c, 'contact'))) {
      return html(
        c,
        pages.problem(viewer(c), 'Too many messages', 'Wait a minute and send it again.'),
        429,
      );
    }
    const id = await storeMessage(c.env.DB, c.get('now'), {
      kind: 'contact',
      uid: c.get('session')?.uid ?? null,
      ...input,
    });
    c.executionCtx.waitUntil(notifyOwner(c.env, c.get('now'), id, { kind: 'contact', ...input }));
    return html(c, pages.thanks(viewer(c), 'contact', id, true));
  });

  app.get('/report', (c) =>
    html(
      c,
      pages.reportPage(
        viewer(c),
        {
          contentUrl: c.req.query('url') ?? '',
          category: '',
          body: '',
          name: '',
          email: '',
          goodFaith: false,
        },
        {},
        c.env.SITE_ORIGIN,
      ),
    ),
  );

  app.post('/report', async (c) => {
    const form = await c.req.parseBody();
    const input = {
      contentUrl: text(form.contentUrl).trim(),
      category: text(form.category),
      body: text(form.body),
      name: text(form.name),
      email: text(form.email).trim(),
      goodFaith: form.goodFaith === 'yes',
    };
    const errors = validateReport(input, c.env.SITE_ORIGIN);
    if (Object.keys(errors).length)
      return html(c, pages.reportPage(viewer(c), input, errors, c.env.SITE_ORIGIN), 400);
    if (!(await underRateLimit(c, 'report'))) {
      return html(
        c,
        pages.problem(viewer(c), 'Too many reports', 'Wait a minute and send it again.'),
        429,
      );
    }
    const id = await storeMessage(c.env.DB, c.get('now'), {
      kind: 'report',
      uid: c.get('session')?.uid ?? null,
      ...input,
    });
    c.executionCtx.waitUntil(notifyOwner(c.env, c.get('now'), id, { kind: 'report', ...input }));
    // Awaited, so the page says "we emailed you" only when the email actually went out.
    const receipt =
      input.email !== '' &&
      (await isOn(c.env.DB, SETTINGS.emailReporters)) &&
      (await sendReceipt(c.env, c.get('now'), id, input));
    return html(c, pages.thanks(viewer(c), 'report', id, input.email !== '', receipt));
  });

  // ---- Static files and everything else ------------------------------------------------------

  /**
   * A static file, kept by browsers and caches for `seconds`. The pages ask for the stylesheet
   * and the script with `?v=`, raised on every change, so those can be kept for a year.
   */
  const asset = async (c: AppContext, seconds: number) => {
    const response = await c.env.ASSETS.fetch(c.req.raw);
    if (response.status !== 200) return response;
    const headers = new Headers(response.headers);
    headers.set(
      'Cache-Control',
      `public, max-age=${String(seconds)}${seconds >= YEAR ? ', immutable' : ''}`,
    );
    return new Response(response.body, { status: 200, headers });
  };
  const YEAR = 365 * 24 * 60 * 60;
  const DAY = 24 * 60 * 60;
  const versioned = (c: AppContext) => asset(c, c.req.query('v') ? YEAR : DAY);
  app.get('/app.css', versioned);
  app.get('/app.js', versioned);
  app.get('/favicon.svg', (c) => asset(c, DAY));
  app.get('/favicon.ico', (c) => asset(c, DAY));
  app.get('/icon-192.png', (c) => asset(c, DAY));
  app.get('/apple-touch-icon.png', (c) => asset(c, DAY));
  app.get('/badges/*', (c) => asset(c, DAY));
  app.get('/fonts/*', (c) => asset(c, 30 * DAY));
  // For search engines, AI crawlers and link previews (docs/DESIGN.md §9c).
  const crawlerAsset = async (c: AppContext, contentType: string) => {
    const response = await c.env.ASSETS.fetch(c.req.raw);
    const headers = new Headers(response.headers);
    if (response.status === 200) headers.set('Content-Type', contentType);
    headers.set('Cache-Control', 'public, max-age=3600');
    return new Response(response.body, { status: response.status, headers });
  };
  app.get('/robots.txt', (c) => crawlerAsset(c, 'text/plain; charset=utf-8'));
  app.get(INDEXNOW_KEY_PATH, (c) => crawlerAsset(c, 'text/plain; charset=utf-8'));
  app.get('/sitemap.xml', (c) => crawlerAsset(c, 'application/xml; charset=utf-8'));
  app.get('/sitemap-pages.xml', (c) => crawlerAsset(c, 'application/xml; charset=utf-8'));
  // Prompts and skills public on the web (DESIGN §4.5): their pages, for search engines.
  app.get('/sitemap-content.xml', async (c) => {
    const origin = c.env.SITE_ORIGIN;
    const [prompts, skills] = await Promise.all([
      webPromptIds(c.env.DB, 20_000),
      webSkillIds(c.env.DB, 20_000),
    ]);
    const day = (at: number) => new Date(at * 1000).toISOString().slice(0, 10);
    const url = (path: string, at: number) =>
      `<url><loc>${origin}${path}</loc><lastmod>${day(at)}</lastmod></url>`;
    const localizedUrls = (path: string, at: number) => {
      const en = `${origin}${path}`;
      const tr = `${origin}${path}?lang=tr`;
      const alts = `<xhtml:link rel="alternate" hreflang="en" href="${en}" /><xhtml:link rel="alternate" hreflang="tr" href="${tr}" /><xhtml:link rel="alternate" hreflang="x-default" href="${en}" />`;
      return [
        `<url><loc>${en}</loc><lastmod>${day(at)}</lastmod>${alts}</url>`,
        `<url><loc>${tr}</loc><lastmod>${day(at)}</lastmod>${alts}</url>`,
      ];
    };
    const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${[
  // The lists of published items, while they have any (localized in en and tr).
  ...(prompts[0] ? localizedUrls('/explore', prompts[0].updatedAt) : []),
  ...(skills[0] ? localizedUrls('/explore/skills', skills[0].updatedAt) : []),
  ...prompts.map((p) => url(`/p/${p.id}`, p.updatedAt)),
  ...skills.map((k) => url(`/s/${k.id}`, k.updatedAt)),
].join('\n')}
</urlset>
`;
    return c.body(body, 200, {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    });
  });
  app.get(
    '/llms.txt',
    (c) =>
      new Response(llmsTxt(addresses(c)), {
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
          'Access-Control-Allow-Origin': '*',
          'Content-Signal': CONTENT_SIGNAL,
        },
      }),
  );
  app.get(
    '/pricing.md',
    (c) =>
      new Response(pricingMd(addresses(c)), {
        headers: {
          'Content-Type': 'text/markdown; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
          'Access-Control-Allow-Origin': '*',
          'Content-Signal': CONTENT_SIGNAL,
        },
      }),
  );
  app.get('/og.png', (c) => asset(c, DAY));
  app.get('/demo-openai.mp4', (c) => asset(c, DAY));

  app.notFound((c) => notFound(c));
  app.onError((error, c) => {
    console.error('website error', error.name);
    return html(c, pages.problem(viewer(c), 'Something went wrong', 'Try again in a moment.'), 500);
  });

  return app;
}
