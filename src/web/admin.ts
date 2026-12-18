import type { Hono } from 'hono';
import {
  adminItem,
  authorByUid,
  contentCounts,
  findByReference,
  listActivity,
  listContent,
  mayRead,
  openReportOn,
  waitingCounts,
  type AdminItem,
} from '../admin';
import { audit, type AuditEvent } from '../audit';
import {
  FeedbackError,
  answerFeedback,
  hideFeedback,
  isFeedbackStatus,
  unansweredFeedback,
} from '../feedback';
import { indexQueued, searchDeps, searchQueueCounts } from '../search';
import {
  probe,
  queueStats,
  queuedItems,
  requeueAll,
  retryNow,
  searchHealth,
  systemReport,
} from '../system';
import { isModel } from '../claude';
import {
  EVALUATION_LIMITS,
  STATE_FILTERS,
  evaluationCounts,
  evaluationSettings,
  evaluationsOf,
  listEvaluations,
  markApproved,
  markReviewed,
  queueUnevaluated,
  requestEvaluation,
  retryFailed,
  usageOf,
  waitingForReview,
  type ItemType,
} from '../evaluations';
import { mailHtml, mailText, type Mail } from '../mail';
import {
  ModerationError,
  accountContent,
  closeMessage,
  confirmAutomatic,
  contentOfDecision,
  decide,
  decisionById,
  decisionForMessage,
  decisionsAbout,
  decisionsOn,
  getMessage,
  listDecisions,
  listMessages,
  resolveContent,
  type Action,
  type Message,
  type ReportedContent,
} from '../moderation';
import { sendDecision } from '../notices';
import { SETTINGS, isOn, setSetting, setSwitch } from '../settings';
import * as pages from './admin-pages';
import type { AppContext, AppEnv } from './http';

/**
 * /admin (docs/DESIGN.md §8b): for 2earl's owner and admins (staff.ts) with a second factor
 * verified through login in the last 15 minutes. Everyone else gets the ordinary "not found".
 */

const ADMIN_FRESHNESS_SECONDS = 15 * 60;
const PAGE_SIZE = 50;

const text = (value: unknown) => (typeof value === 'string' ? value : '');
const isItemType = (value: string): value is ItemType => value === 'prompt' || value === 'skill';

const NO_FORM: pages.DecisionForm = {
  action: '',
  ground: '',
  law: '',
  explanation: '',
  suspendDays: '',
};

export function registerAdmin(
  app: Hono<AppEnv>,
  notFound: (c: AppContext, what?: string) => Response | Promise<Response>,
): void {
  /** The admin's uid, or the answer for someone who can't go on. */
  function requireAdmin(c: AppContext): string | Response | Promise<Response> {
    const session = c.get('session');
    const address = new URL(c.req.url);
    const again = `/signin?admin=1&return=${encodeURIComponent(
      c.req.method === 'GET' ? address.pathname + address.search : '/admin',
    )}`;
    if (!session) return c.redirect(again, 302);
    if (!c.get('admin')) return notFound(c);
    if (session.aal2At === null || c.get('now') - session.aal2At > ADMIN_FRESHNESS_SECONDS) {
      // A form isn't sent again after signing in, so say that nothing happened and keep the text.
      return c.req.method === 'GET' ? c.redirect(again, 302) : c.html(pages.confirmAgain(), 403);
    }
    return session.uid;
  }

  const log = (c: AppContext, uid: string, event: AuditEvent, detail: Record<string, unknown>) =>
    audit(c.env.DB, c.get('now'), event, {
      actorUserId: uid,
      clientId: 'promptshare.cc',
      detail,
    });

  async function readDecision(c: AppContext): Promise<pages.DecisionForm> {
    const raw = await c.req.parseBody();
    return {
      action: text(raw.action),
      ground: text(raw.ground),
      law: text(raw.law),
      explanation: text(raw.explanation),
      suspendDays: text(raw.suspendDays),
    };
  }

  /** Decides as this admin, with everything that follows from a decision about an item. */
  async function decideAs(
    c: AppContext,
    uid: string,
    form: pages.DecisionForm,
    content: ReportedContent | null,
    messageId: string | null,
  ): Promise<string> {
    const db = c.env.DB;
    const now = c.get('now');
    const item = content?.type === 'prompt' || content?.type === 'skill' ? content : null;
    const found = item
      ? (await evaluationsOf(db, item.type, item.id)).some(
          (e) => e.reviewedAt === null && (e.outcome === 'flagged' || e.outcome === 'blocked'),
        )
      : false;
    const id = await decide(db, now, {
      messageId,
      content,
      action: form.action as Action,
      ground: form.ground === 'illegal' || form.ground === 'terms' ? form.ground : null,
      law: form.law,
      explanation: form.explanation,
      suspendDays: Number.parseInt(form.suspendDays, 10),
      decidedBy: uid,
      foundByClaude: found && messageId === null,
    });
    // "No action" on a report leaves what Claude flagged for its own review.
    if (item && form.action === 'reverse') await markApproved(db, now, item.type, item.id, uid);
    else if (item && form.action !== 'none')
      await markReviewed(db, now, item.type, item.id, 'decided', uid);
    await log(c, uid, 'admin.decided', {
      action: form.action,
      ...(item ? { [item.type]: item.id } : {}),
      ...(messageId ? { message: messageId } : {}),
      decision: id,
    });
    return id;
  }

  // ---- Overview, review, evaluations ------------------------------------------------------------

  app.get('/admin', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    const db = c.env.DB;
    const now = c.get('now');
    const [waiting, settings, counts, used, content, review, messages, search, feedback, report] =
      await Promise.all([
        waitingCounts(db),
        evaluationSettings(c.env),
        evaluationCounts(db, now),
        usageOf(db, now),
        contentCounts(db, now),
        waitingForReview(db, 5),
        listMessages(db, true),
        searchQueueCounts(db),
        unansweredFeedback(db),
        systemReport(c.env, searchDeps(c.env), now),
      ]);
    return c.html(
      pages.overview({
        now,
        waiting,
        settings,
        counts,
        usedToday: used.runs,
        content,
        review,
        messages: messages.slice(0, 5),
        search,
        feedback,
        searchHealth: searchHealth(report),
      }),
    );
  });

  app.get('/admin/review', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    return c.html(
      pages.reviewList(
        await waitingForReview(c.env.DB),
        await waitingCounts(c.env.DB),
        c.req.query('done'),
      ),
    );
  });

  app.get('/admin/evaluations', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    const db = c.env.DB;
    const now = c.get('now');
    const filter = STATE_FILTERS.find((f) => f === c.req.query('show')) ?? 'all';
    const page = Math.min(Math.max(Number.parseInt(c.req.query('page') ?? '1', 10) || 1, 1), 200);
    const [waiting, settings, counts, used, evaluations] = await Promise.all([
      waitingCounts(db),
      evaluationSettings(c.env),
      evaluationCounts(db, now),
      usageOf(db, now),
      listEvaluations(db, filter, (page - 1) * PAGE_SIZE, PAGE_SIZE + 1),
    ]);
    return c.html(
      pages.evaluationList({
        now,
        waiting,
        settings,
        counts,
        usedToday: used.runs,
        filter,
        evaluations: evaluations.slice(0, PAGE_SIZE),
        page,
        more: evaluations.length > PAGE_SIZE,
        done: c.req.query('done'),
      }),
    );
  });

  app.post('/admin/evaluations/retry', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    await retryFailed(c.env.DB);
    await log(c, uid, 'admin.evaluation_requested', { which: 'failed ones' });
    return c.redirect('/admin/evaluations?done=queued', 303);
  });

  app.post('/admin/evaluations/queue', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    const settings = await evaluationSettings(c.env);
    await queueUnevaluated(c.env.DB, c.get('now'), settings.private);
    await log(c, uid, 'admin.evaluation_requested', { which: 'everything not evaluated yet' });
    return c.redirect('/admin/evaluations?done=queued', 303);
  });

  // ---- System (docs/DESIGN.md §8c) -----------------------------------------------------------------

  app.get('/admin/system', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    const db = c.env.DB;
    const now = c.get('now');
    const deps = searchDeps(c.env);
    const query = (c.req.query('q') ?? '').trim().slice(0, 200);
    const [waiting, report, queue, tried] = await Promise.all([
      waitingCounts(db),
      systemReport(c.env, deps, now),
      queuedItems(db),
      query && deps ? probe(db, deps, query) : null,
    ]);
    const ran = c.req.query('ran');
    return c.html(
      pages.systemPage({
        waiting,
        report,
        queue,
        query,
        probe: tried,
        done: c.req.query('done') ?? null,
        ran:
          ran === undefined
            ? null
            : ran === 'failed'
              ? 'The run failed; the items wait for their retry. The error is under Indexing.'
              : ran === '0'
                ? 'Nothing was due.'
                : `Indexed ${ran} items. The index applies them within seconds to minutes.`,
      }),
    );
  });

  app.post('/admin/system/search/run', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    const deps = searchDeps(c.env);
    if (!deps) return c.redirect('/admin/system?ran=failed', 303);
    const due = (await queueStats(c.env.DB, c.get('now'))).due;
    const done = await indexQueued(c.env.DB, deps, c.get('now'));
    await log(c, uid, 'admin.search_action', { action: 'run', done });
    return c.redirect(`/admin/system?ran=${due > 0 && done === 0 ? 'failed' : String(done)}`, 303);
  });

  app.post('/admin/system/search/retry', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    const items = await retryNow(c.env.DB);
    await log(c, uid, 'admin.search_action', { action: 'retry', items });
    return c.redirect('/admin/system?done=retried', 303);
  });

  app.post('/admin/system/search/reindex', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    const items = await requeueAll(c.env.DB, c.get('now'));
    await log(c, uid, 'admin.search_action', { action: 'reindex', items });
    return c.redirect('/admin/system?done=requeued', 303);
  });

  // ---- The feedback board (docs/DESIGN.md §9e) ----------------------------------------------------

  app.post('/admin/feedback/:id/answer', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    const id = c.req.param('id');
    const form = await c.req.parseBody();
    const status = isFeedbackStatus(form.status) ? form.status : null;
    if (!status) return notFound(c);
    try {
      if (!(await answerFeedback(c.env.DB, id, c.get('now'), status, text(form.answer)))) {
        return await notFound(c);
      }
    } catch (error) {
      if (!(error instanceof FeedbackError)) throw error;
      return c.redirect(`/feedback/${encodeURIComponent(id)}?error=answer`, 303);
    }
    await log(c, uid, 'admin.feedback_answered', { feedback: id, status });
    return c.redirect(`/feedback/${encodeURIComponent(id)}`, 303);
  });

  app.post('/admin/feedback/:id/hide', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    const id = c.req.param('id');
    const hidden = (await c.req.parseBody()).hidden === 'yes';
    if (!(await hideFeedback(c.env.DB, id, c.get('now'), hidden))) return notFound(c);
    await log(c, uid, 'admin.feedback_hidden', { feedback: id, hidden });
    return c.redirect(`/feedback/${encodeURIComponent(id)}`, 303);
  });

  // ---- One item -----------------------------------------------------------------------------------

  async function itemOf(c: AppContext): Promise<AdminItem | null> {
    const type = c.req.param('type') ?? '';
    return isItemType(type) ? adminItem(c.env.DB, type, c.req.param('id') ?? '') : null;
  }

  async function showItem(
    c: AppContext,
    uid: string,
    item: AdminItem,
    form = NO_FORM,
    error: string | null = null,
  ) {
    const db = c.env.DB;
    const [settings, readable, evaluations, decisions, waiting, report] = await Promise.all([
      evaluationSettings(c.env),
      mayRead(db, item),
      evaluationsOf(db, item.type, item.id),
      decisionsOn(db, item.id),
      waitingCounts(db),
      openReportOn(db, item.id),
    ]);
    // Reading someone's private text leaves a trace, once an hour per admin and item.
    if (readable && item.visibility === 'private') {
      const seen = await db
        .prepare(
          `SELECT 1 AS yes FROM audit_events WHERE event = 'admin.private_viewed'
             AND actor_user_id = ? AND at > ? AND instr(detail, ?) > 0`,
        )
        .bind(uid, c.get('now') - 60 * 60, item.id)
        .first();
      if (!seen) await log(c, uid, 'admin.private_viewed', { [item.type]: item.id });
    }
    return c.html(
      pages.itemPage({
        now: c.get('now'),
        item,
        readable,
        sendable: item.visibility !== 'private' || item.status !== 'active' || settings.private,
        evaluations,
        decisions,
        report,
        waiting,
        form,
        error,
        done: c.req.query('done'),
      }),
      error ? 400 : 200,
    );
  }

  app.get('/admin/items/:type/:id', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    const item = await itemOf(c);
    return item ? showItem(c, uid, item) : notFound(c);
  });

  app.post('/admin/items/:type/:id/decide', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    const item = await itemOf(c);
    if (!item) return notFound(c);
    const form = await readDecision(c);
    const waited = (await evaluationsOf(c.env.DB, item.type, item.id)).some(
      (e) => e.reviewedAt === null && (e.outcome === 'flagged' || e.outcome === 'blocked'),
    );
    try {
      await decideAs(
        c,
        uid,
        form,
        {
          type: item.type,
          id: item.id,
          title: item.title,
          body: item.body,
          ownerUid: item.ownerUid,
          ownerHandle: item.author,
          visibility: item.visibility,
          status: item.status,
        },
        null,
      );
    } catch (error) {
      if (!(error instanceof ModerationError)) throw error;
      return showItem(c, uid, item, form, error.message);
    }
    // From the review list, back to what still waits; otherwise stay with the item.
    const done = form.action === 'reverse' ? 'unblocked' : 'decided';
    return c.redirect(
      `${waited ? '/admin/review' : `/admin/items/${item.type}/${item.id}`}?done=${done}`,
      303,
    );
  });

  app.post('/admin/items/:type/:id/approve', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    const item = await itemOf(c);
    // A blocked item needs a decision with reasons: the author was told it breaks the rules.
    if (!item || item.status !== 'active') return notFound(c);
    if (await markReviewed(c.env.DB, c.get('now'), item.type, item.id, 'approved', uid))
      await log(c, uid, 'admin.approved', { [item.type]: item.id });
    return c.redirect('/admin/review?done=approved', 303);
  });

  app.post('/admin/items/:type/:id/confirm', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    const item = await itemOf(c);
    if (!item || item.status === 'active') return notFound(c);
    if (await markReviewed(c.env.DB, c.get('now'), item.type, item.id, 'confirmed', uid)) {
      await confirmAutomatic(c.env.DB, c.get('now'), item.type, item.id);
      await log(c, uid, 'admin.confirmed', { [item.type]: item.id });
    }
    return c.redirect('/admin/review?done=confirmed', 303);
  });

  app.post('/admin/items/:type/:id/evaluate', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    const item = await itemOf(c);
    if (!item) return notFound(c);
    const path = `/admin/items/${item.type}/${item.id}`;
    // A private item's text goes to Claude only where that is switched on.
    const { private: privateToo } = await evaluationSettings(c.env);
    if (item.visibility === 'private' && item.status === 'active' && !privateToo)
      return notFound(c);
    await requestEvaluation(c.env.DB, c.get('now'), item.type, item.id);
    await log(c, uid, 'admin.evaluation_requested', { [item.type]: item.id });
    return c.redirect(`${path}?done=queued`, 303);
  });

  // ---- Content and authors --------------------------------------------------------------------------

  app.get('/admin/content', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    const query = text(c.req.query('q')).trim().slice(0, 300);
    const found = query ? await findByReference(c.env.DB, query) : null;
    if (found && 'item' in found)
      return c.redirect(`/admin/items/${found.item.type}/${found.item.id}`, 302);
    if (found) return c.redirect(`/admin/authors/${found.uid}`, 302);
    const filter = c.req.query('show') === 'blocked' ? 'blocked' : 'public';
    return c.html(
      pages.contentList(
        await listContent(c.env.DB, filter, query),
        filter,
        query,
        await waitingCounts(c.env.DB),
      ),
    );
  });

  async function showAuthor(c: AppContext, error: string | null = null) {
    const author = await authorByUid(c.env.DB, c.req.param('uid') ?? '');
    if (!author) return notFound(c);
    return c.html(
      pages.authorPage(
        author,
        await decisionsAbout(c.env.DB, author.uid),
        await waitingCounts(c.env.DB),
        c.get('now'),
        error,
        c.req.query('done'),
      ),
      error ? 400 : 200,
    );
  }

  app.get('/admin/authors/:uid', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    return showAuthor(c);
  });

  app.post('/admin/authors/:uid/decide', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    const author = await authorByUid(c.env.DB, c.req.param('uid'));
    // Without a handle there is no publishing to suspend.
    if (!author?.handle) return notFound(c);
    try {
      await decideAs(
        c,
        uid,
        await readDecision(c),
        await accountContent(c.env.DB, author.uid),
        null,
      );
    } catch (error) {
      if (!(error instanceof ModerationError)) throw error;
      return showAuthor(c, error.message);
    }
    return c.redirect(`/admin/authors/${author.uid}?done=decided`, 303);
  });

  // ---- Messages: reports, contests, contact ------------------------------------------------------------

  app.get('/admin/messages', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    const open = c.req.query('closed') !== '1';
    return c.html(
      pages.messageList(
        await listMessages(c.env.DB, open),
        open,
        await waitingCounts(c.env.DB),
        c.req.query('done'),
      ),
    );
  });

  /** What a message is about: the content reported, or of the decision contested. */
  async function aboutMessage(c: AppContext, message: Message) {
    const { DB, STATE_ENCRYPTION_KEY: secret, SITE_ORIGIN: origin } = c.env;
    const contested = message.decisionId ? await decisionById(DB, message.decisionId) : null;
    const content = contested
      ? await contentOfDecision(DB, secret, origin, contested)
      : await resolveContent(DB, secret, origin, message.contentUrl);
    return { contested, content };
  }

  async function showMessage(
    c: AppContext,
    id: string,
    form = NO_FORM,
    error: string | null = null,
  ) {
    const message = await getMessage(c.env.DB, id);
    if (!message) return notFound(c);
    const { contested, content } = await aboutMessage(c, message);
    const decision = await decisionForMessage(c.env.DB, message.id);
    return c.html(
      pages.adminMessage(
        message,
        content,
        decision,
        contested,
        form,
        error,
        await waitingCounts(c.env.DB),
      ),
      error ? 400 : 200,
    );
  }

  app.get('/admin/messages/:id', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    return showMessage(c, c.req.param('id'));
  });

  app.post('/admin/messages/:id/decide', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    const id = c.req.param('id');
    const message = await getMessage(c.env.DB, id);
    if (!message || message.kind === 'contact' || message.closedAt !== null) return notFound(c);
    const form = await readDecision(c);
    const { content } = await aboutMessage(c, message);
    try {
      const decision = await decisionById(
        c.env.DB,
        await decideAs(c, uid, form, content, message.id),
      );
      if (
        decision &&
        message.kind === 'report' &&
        (await isOn(c.env.DB, SETTINGS.emailReporters))
      ) {
        await sendDecision(c.env, c.get('now'), message, decision);
      }
      return c.redirect(`/admin/messages/${id}`, 303);
    } catch (error) {
      if (!(error instanceof ModerationError)) throw error;
      return showMessage(c, id, form, error.message);
    }
  });

  app.post('/admin/messages/:id/close', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    const message = await getMessage(c.env.DB, c.req.param('id'));
    if (!message) return notFound(c);
    await closeMessage(c.env.DB, c.get('now'), message.id);
    await log(c, uid, 'admin.message_closed', { message: message.id });
    return c.redirect('/admin/messages?done=closed', 303);
  });

  // ---- Log ---------------------------------------------------------------------------------------------

  app.get('/admin/log', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    const view = c.req.query('show') === 'activity' ? 'activity' : 'decisions';
    return c.html(
      pages.logPage(
        view,
        view === 'decisions' ? await listDecisions(c.env.DB) : [],
        view === 'activity' ? await listActivity(c.env.DB) : [],
        await waitingCounts(c.env.DB),
      ),
    );
  });

  // ---- Settings ------------------------------------------------------------------------------------------

  async function showSettings(c: AppContext, result: { test?: string; error?: string } = {}) {
    const db = c.env.DB;
    const now = c.get('now');
    return c.html(
      pages.settingsPage({
        waiting: await waitingCounts(db),
        settings: await evaluationSettings(c.env),
        counts: await evaluationCounts(db, now),
        usedToday: (await usageOf(db, now)).runs,
        month: await usageOf(db, now, 30),
        emailReporters: await isOn(db, SETTINGS.emailReporters),
        testResult: result.test ?? null,
        error: result.error ?? null,
        done: c.req.query('done'),
      }),
      result.error ? 400 : 200,
    );
  }

  app.get('/admin/settings', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    return showSettings(c);
  });

  app.post('/admin/settings/evaluation', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    const db = c.env.DB;
    const now = c.get('now');
    const raw = await c.req.parseBody();
    const before = await evaluationSettings(c.env);
    const after = {
      paused: raw.evaluate !== 'on',
      private: raw.private === 'on',
      block: raw.block === 'on',
    };
    const perDay = Number(text(raw.perDay));
    if (!isModel(raw.model)) return showSettings(c, { error: 'Choose a model.' });
    if (
      !text(raw.perDay) ||
      !Number.isInteger(perDay) ||
      perDay < 0 ||
      perDay > EVALUATION_LIMITS.perDayMax
    )
      return showSettings(c, {
        error: `Evaluations a day: a number from 0 to ${EVALUATION_LIMITS.perDayMax.toLocaleString('en')}.`,
      });
    // The privacy policy says private items aren't sent, until a new one is published (LEGAL.md §6).
    if (after.private && !before.private && raw.published !== 'yes')
      return showSettings(c, {
        error:
          'Not saved. Evaluating private items needs a privacy policy that says so. Publish it, then tick that it covers them.',
      });
    await setSwitch(db, SETTINGS.evaluationPaused, after.paused, now);
    await setSwitch(db, SETTINGS.evaluatePrivate, after.private, now);
    await setSwitch(db, SETTINGS.blockAutomatically, after.block, now);
    await setSetting(db, SETTINGS.evaluationModel, raw.model, now);
    await setSetting(db, SETTINGS.evaluationsPerDay, String(perDay), now);
    if (after.private && !before.private) await queueUnevaluated(db, now, true);
    await log(c, uid, 'admin.settings_changed', {
      evaluate: !after.paused,
      private: after.private,
      block: after.block,
      model: raw.model,
      perDay,
    });
    return c.redirect('/admin/settings?done=saved', 303);
  });

  app.post('/admin/settings', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    const on = (await c.req.parseBody()).emailReporters === 'on';
    await setSwitch(c.env.DB, SETTINGS.emailReporters, on, c.get('now'));
    await log(c, uid, 'admin.settings_changed', { emailReporters: on });
    return c.redirect('/admin/settings?done=saved', 303);
  });

  /** Tries the paid sending path: whether Workers Paid and the sending domain are set up. */
  app.post('/admin/settings/test', async (c) => {
    const uid = await requireAdmin(c);
    if (typeof uid !== 'string') return uid;
    // Only while automatic emails are on: off, nothing is sent to reporters, so there is
    // nothing to test.
    if (!(await isOn(c.env.DB, SETTINGS.emailReporters))) return notFound(c);
    const to = text((await c.req.parseBody()).to).trim();
    const mail: Mail = {
      subject: 'Prompt Share: test email',
      preview: 'Sending to any address works.',
      heading: 'Test email',
      body: [
        'This is a test from the Prompt Share moderation settings. Sending to any address works.',
      ],
      reason: 'You got this email because the Prompt Share owner sent a test to this address.',
    };
    let result: string;
    try {
      await c.env.MAILER.send({
        to,
        from: { email: 'noreply@promptshare.cc', name: 'Prompt Share' },
        replyTo: 'legal@2earl.com',
        subject: mail.subject,
        text: mailText(mail),
        html: mailHtml(mail),
      });
      result = `Sent to ${to}. Sending to any address works.`;
    } catch (error) {
      const code = (error as { code?: unknown }).code;
      result = `Not sent (${typeof code === 'string' ? code : error instanceof Error ? error.message : 'unknown'}). Check the Workers Paid plan and promptshare.cc in Email Sending.`;
    }
    return showSettings(c, { test: result });
  });
}
