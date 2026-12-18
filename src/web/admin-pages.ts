import type {
  Activity,
  AdminItem,
  AdminItemSummary,
  Author,
  ContentCounts,
  ContentFilter,
} from '../admin';
import { CATEGORIES as RULES, MODELS, URGENT, isModel, type ModelId } from '../claude';
import {
  EVALUATION_LIMITS,
  STATE_FILTERS,
  costOf,
  type Evaluation,
  type EvaluationCounts,
  type EvaluationSettings,
  type StateFilter,
} from '../evaluations';
import {
  ACTIONS,
  type Action,
  type Decision,
  type Message,
  type ReportedContent,
} from '../moderation';
import { decisionText } from '../notices';
import { searchHealth, type Probe, type QueuedItem, type SystemReport } from '../system';
import { currentAdmin } from './i18n';
import { CATEGORIES } from './messages';
import { copyRow, dateOf, esc, layout, visibilityTag, when } from './pages';

/**
 * The admin pages at /admin (docs/DESIGN.md §8b), for 2earl's owner and admins. In English only:
 * the whole page is marked translate="no", so a Turkish admin never sees half a translation.
 */

export interface Waiting {
  review: number;
  messages: number;
}

type Tab = '' | 'review' | 'evaluations' | 'content' | 'messages' | 'system' | 'log' | 'settings';

function adminPage(title: string, tab: Tab | null, waiting: Waiting, main: string): string {
  const link = (to: Tab, label: string, count = 0) =>
    `<a href="/admin${to ? `/${to}` : ''}"${tab === to ? ' aria-current="page"' : ''}>${label}${count ? ` <span class="count">${String(count)}</span>` : ''}</a>`;
  // The header's link shows the same number as the tabs.
  const admin = currentAdmin();
  if (admin) admin.waiting = waiting.review + waiting.messages;
  return layout(
    `${title} · Admin`,
    `<div class="admin" translate="no" lang="en">
<nav class="tabs" aria-label="Admin">${link('', 'Overview')}${link('review', 'Review', waiting.review)}${link('evaluations', 'Evaluations')}${link('content', 'Content')}${link('messages', 'Messages', waiting.messages)}${link('system', 'System')}${link('log', 'Log')}${link('settings', 'Settings')}</nav>
${main}
</div>`,
    { signedIn: true },
    '/admin',
  );
}

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
const itemPath = (type: string, id: string) => `/admin/items/${type}/${esc(id)}`;
const kindOf = (type: string) => (type === 'skill' ? 'Skill' : 'Prompt');
const by = (author: string | null) => (author ? `@${esc(author)}` : 'no handle');

const categoryLabel = (category: string): string =>
  category in CATEGORIES ? CATEGORIES[category as keyof typeof CATEGORIES] : category;

const KIND_LABEL = { contact: 'Message', report: 'Report', appeal: 'Contest' } as const;

// ---- Evaluations, as chips and rows ---------------------------------------------------------------

/** Where an evaluation stands, in one word. */
function stateChip(e: Evaluation): string {
  const chip = (kind: string, text: string) => `<span class="tag ${kind}">${text}</span>`;
  if (e.state === 'running') return chip('tag-info tag-live', 'Claude is reading');
  if (e.state === 'queued') return chip('', e.attempts > 0 || e.note ? 'Trying again' : 'Waiting');
  if (e.state === 'failed') return chip('tag-alert', 'Failed');
  if (e.state === 'skipped') return chip('', 'Skipped');
  if (e.outcome === 'clear') return chip('tag-good', 'Follows the rules');
  if (e.outcome === 'blocked') return chip('tag-alert', 'Blocked');
  return chip('tag-wait', 'Flagged');
}

/** What an admin, or a newer evaluation, made of it. */
const REVIEWED = {
  approved: 'an admin found nothing wrong',
  confirmed: 'an admin agreed',
  decided: 'an admin decided',
  superseded: 'a newer evaluation replaced it',
} as const;

const CAUSE = {
  saved: 'saved',
  changed: 'changed',
  published: 'made public',
  requested: 'asked for by an admin',
  existing: 'was there before',
} as const;

const rules = (e: Evaluation) =>
  e.categories
    .map(
      (c) =>
        `<span class="tag ${URGENT.has(c) ? 'tag-alert' : 'tag-wait'}">${esc(RULES[c])}</span>`,
    )
    .join(' ');

function evaluationTiming(e: Evaluation, now: number): string {
  if (e.state === 'queued') {
    const tryAt =
      e.nextTryAt > now
        ? ` · next try in ${plural(Math.ceil((e.nextTryAt - now) / 60), 'minute')}`
        : '';
    return `${CAUSE[e.cause]} ${dateOf(e.queuedAt)}${tryAt}${e.note ? ` · ${esc(e.note)}` : ''}`;
  }
  if (e.state === 'running') return `started ${dateOf(e.startedAt ?? e.queuedAt)}`;
  const took =
    e.state === 'done' && e.startedAt !== null && e.finishedAt !== null
      ? ` · took ${plural(Math.max(1, e.finishedAt - e.startedAt), 'second')}`
      : '';
  return `${dateOf(e.finishedAt ?? e.queuedAt)}${took}${e.note ? ` · ${esc(e.note)}` : ''}`;
}

/** A private item's title is its author's, unless there is a reason to look (admin.ts mayRead). */
const mayShow = (e: Evaluation) =>
  e.visibility !== 'private' ||
  e.outcome === 'blocked' ||
  (e.outcome === 'flagged' && e.reviewedAt === null);

function evaluationRow(e: Evaluation, now: number): string {
  return `<li><a href="${itemPath(e.type, e.itemId)}"><span class="item-title">${mayShow(e) ? esc(e.title ?? 'Deleted') : `Private ${e.type}`}</span>
<span class="item-meta">${stateChip(e)} ${kindOf(e.type)} by ${by(e.author)} · ${evaluationTiming(e, now)}</span>
${e.summary && e.outcome !== 'clear' && mayShow(e) ? `<span class="item-text">${esc(e.summary)}</span>` : ''}</a></li>`;
}

function reviewRow(e: Evaluation): string {
  return `<li><a href="${itemPath(e.type, e.itemId)}"><span class="item-title">${esc(e.title ?? 'Deleted')}</span>
<span class="item-meta">${stateChip(e)} ${rules(e)} ${kindOf(e.type)} by ${by(e.author)} · ${dateOf(e.finishedAt ?? e.queuedAt)}</span>
<span class="item-text">${esc(e.summary ?? '')}</span></a></li>`;
}

function messageRow(m: Message): string {
  return `<li><a href="/admin/messages/${esc(m.id)}"><span class="item-title">${KIND_LABEL[m.kind]}${m.category ? ` · ${esc(categoryLabel(m.category))}` : ''}</span>
<span class="item-meta">${dateOf(m.createdAt)} · ${esc(m.body.slice(0, 140))}${m.body.length > 140 ? '…' : ''}</span></a></li>`;
}

/** Whether evaluations are running, and if not, what to do about it. */
function evaluationStatus(
  settings: EvaluationSettings,
  counts: EvaluationCounts,
  usedToday: number,
): string {
  const line = (kind: string, word: string, text: string) =>
    `<p class="admin-status"><span class="tag ${kind}">${word}</span> ${text}</p>`;
  const waiting = `${plural(counts.queued, 'item')} waiting`;
  if (!settings.ready)
    return line(
      'tag-wait',
      'Not set up',
      `Claude evaluates nothing yet: the Worker has no <code>ANTHROPIC_API_KEY</code>. Add it as a secret of the GitHub <code>production</code> environment and deploy. ${waiting}.`,
    );
  if (settings.paused)
    return line(
      'tag-wait',
      'Paused',
      `${waiting}. <a href="/admin/settings">Resume in Settings</a>.`,
    );
  if (usedToday >= settings.perDay)
    return line(
      'tag-wait',
      'Day’s limit reached',
      `${plural(usedToday, 'evaluation')} today. ${waiting}, until midnight UTC or a <a href="/admin/settings">higher limit</a>.`,
    );
  if (counts.problem && counts.running === 0)
    return line(
      'tag-alert',
      'Trouble',
      `${esc(counts.problem)} It tries again by itself. ${waiting}.`,
    );
  return line(
    'tag-good',
    'Running',
    `${MODELS[settings.model].name} · ${counts.running + counts.queued === 0 ? 'nothing waiting' : waiting}${counts.lastDone ? ` · last one ${dateOf(counts.lastDone)}` : ''} · ${settings.block ? 'blocks what it is sure about' : 'flags, and an admin decides'}`,
  );
}

const stat = (href: string, n: number, label: string, alert = false) =>
  `<a href="${href}"${alert && n > 0 ? ' class="stat-alert"' : ''}><strong>${n.toLocaleString('en')}</strong><span>${label}</span></a>`;

// ---- Overview ---------------------------------------------------------------------------------------

export function overview(data: {
  now: number;
  waiting: Waiting;
  settings: EvaluationSettings;
  counts: EvaluationCounts;
  usedToday: number;
  content: ContentCounts;
  review: Evaluation[];
  messages: Message[];
  /** Search by meaning (DESIGN §4.6): items whose vectors wait to be brought up to date. */
  search: { waiting: number; failing: number };
  /** Open feedback posts nobody answered yet (DESIGN §9e). */
  feedback: number;
  /** Search by meaning in one word (DESIGN §8c). */
  searchHealth: ReturnType<typeof searchHealth>;
}): string {
  const { waiting, counts, content } = data;
  const nothing = data.review.length + data.messages.length === 0;
  return adminPage(
    'Overview',
    '',
    waiting,
    `<h1>Overview</h1>
<div data-live="15">
${evaluationStatus(data.settings, counts, data.usedToday)}
<nav class="stats" aria-label="Numbers">
${stat('/admin/review', counts.review, 'to review', true)}
${stat('/admin/messages', waiting.messages, 'open messages', true)}
${stat('/admin/evaluations?show=active', counts.queued + counts.running, 'being evaluated')}
${stat('/admin/evaluations?show=failed', counts.failed, 'failed', true)}
</nav>
<section class="admin-section" aria-labelledby="needs-title">
<h2 id="needs-title">Needs you</h2>
${
  nothing
    ? '<p class="empty">Nothing waits for you. What Claude flags, reports and contests appear here.</p>'
    : `<ul class="list">${data.review.map(reviewRow).join('')}${data.messages.map(messageRow).join('')}</ul>`
}
</section>
<section class="admin-section" aria-labelledby="day-title">
<h2 id="day-title">Last 24 hours</h2>
<p>Claude cleared ${plural(counts.clearToday, 'item')}, flagged ${String(counts.flaggedToday)} and blocked ${String(counts.blockedToday)}.</p>
<h2>On the site</h2>
<p>${plural(content.prompts, 'public prompt')} and ${plural(content.skills, 'public skill')}, ${String(content.published)} made public in the last 7 days. <a href="/admin/content?show=blocked">${plural(content.blocked, 'blocked item')}</a>, ${plural(content.suspended, 'author')} suspended from publishing.</p>
<p><span class="tag ${HEALTH_TAG[data.searchHealth.state]}">${HEALTH_WORD[data.searchHealth.state]}</span> Search by meaning: ${esc(data.searchHealth.text)}${data.search.waiting ? ` · ${plural(data.search.waiting, 'item')} waiting${data.search.failing ? `, ${String(data.search.failing)} after a failure` : ''}` : ''}. <a href="/admin/system">Details in System</a>.</p>
<p><a href="/feedback?sort=new&amp;status=open">${plural(data.feedback, 'feedback post')}</a> without an answer.</p>
</section>
</div>`,
  );
}

// ---- Review ------------------------------------------------------------------------------------------

/** What the last action did, shown on the page it returns to. */
const DONE: Record<string, string> = {
  decided: 'Decided. The author can read the reasons on their account page.',
  approved: 'Cleared. It won’t be flagged again unless its text changes.',
  confirmed: 'Confirmed. It stays blocked.',
  unblocked: 'Unblocked.',
  queued: 'In the queue. Claude reads it within a minute or two.',
  closed: 'Closed.',
  saved: 'Saved.',
};
const doneNote = (done: string | undefined) =>
  done && Object.hasOwn(DONE, done) ? `<p class="muted" role="status">${DONE[done] ?? ''}</p>` : '';

export function reviewList(
  evaluations: Evaluation[],
  waiting: Waiting,
  done: string | undefined,
): string {
  return adminPage(
    'Review',
    'review',
    waiting,
    `<h1>Review</h1>
${doneNote(done)}
<p class="lede">What Claude flagged or blocked, until an admin has looked. Urgent ones first, then oldest first.</p>
${evaluations.length ? `<ul class="list">${evaluations.map(reviewRow).join('')}</ul>` : '<p class="empty">Nothing to review.</p>'}`,
  );
}

// ---- Evaluations -------------------------------------------------------------------------------------

const FILTER_LABEL: Record<StateFilter, string> = {
  all: 'All',
  active: 'In progress',
  clear: 'Cleared',
  flagged: 'Flagged',
  blocked: 'Blocked',
  failed: 'Failed',
  skipped: 'Skipped',
};

export function evaluationList(data: {
  now: number;
  waiting: Waiting;
  settings: EvaluationSettings;
  counts: EvaluationCounts;
  usedToday: number;
  filter: StateFilter;
  evaluations: Evaluation[];
  page: number;
  more: boolean;
  done: string | undefined;
}): string {
  const { filter, page } = data;
  const address = (n: number) =>
    `/admin/evaluations?show=${filter}${n > 1 ? `&page=${String(n)}` : ''}`;
  const chips = STATE_FILTERS.map(
    (f) =>
      `<a href="/admin/evaluations${f === 'all' ? '' : `?show=${f}`}"${f === filter ? ' aria-current="true"' : ''}>${FILTER_LABEL[f]}</a>`,
  ).join('');
  return adminPage(
    'Evaluations',
    'evaluations',
    data.waiting,
    `<h1>Evaluations</h1>
${doneNote(data.done)}
<p class="lede">Claude reads each item in the background: it waits, Claude reads it, and the result shows here. This page keeps itself up to date.</p>
<nav class="chips" aria-label="Which evaluations">${chips}</nav>
<div data-live="5">
${evaluationStatus(data.settings, data.counts, data.usedToday)}
${data.evaluations.length ? `<ul class="list">${data.evaluations.map((e) => evaluationRow(e, data.now)).join('')}</ul>` : '<p class="empty">No evaluations here.</p>'}
${page > 1 || data.more ? `<nav class="actions admin-pages" aria-label="Pages">${page > 1 ? `<a class="text-link" href="${address(page - 1)}">Newer</a>` : ''}${data.more ? `<a class="text-link" href="${address(page + 1)}">Older</a>` : ''}</nav>` : ''}
</div>
<div class="danger-zone">
${data.counts.failed ? `<form method="post" action="/admin/evaluations/retry"><button class="button button-quiet" type="submit">Try the ${plural(data.counts.failed, 'failed one')} again</button></form>` : ''}
<form method="post" action="/admin/evaluations/queue"><button class="button button-quiet" type="submit">Evaluate everything not evaluated yet</button></form>
</div>`,
  );
}

// ---- One item ------------------------------------------------------------------------------------------

function tokens(e: Evaluation): string {
  if (!e.model) return '';
  // The API may answer with a dated name of the model asked for.
  const model = Object.keys(MODELS).find((m) => e.model?.startsWith(m));
  const cost = isModel(model) ? costOf(model, e.inputTokens, e.outputTokens) : null;
  return `${esc(isModel(model) ? MODELS[model].name : e.model)} · ${(e.inputTokens + e.outputTokens).toLocaleString('en')} tokens${cost === null ? '' : ` · $${cost.toFixed(cost < 0.01 ? 4 : 2)}`}`;
}

function evaluationEntry(e: Evaluation, now: number, readable: boolean): string {
  return `<li class="step">
<p>${stateChip(e)} ${rules(e)}</p>
${e.summary && readable ? `<p>${esc(e.summary)}</p>` : ''}
${e.evidence.length && readable ? `<ul class="quotes">${e.evidence.map((q) => `<li><q>${esc(q)}</q></li>`).join('')}</ul>` : ''}
<p class="muted">${evaluationTiming(e, now)}${e.confidence ? ` · ${e.confidence} confidence` : ''}${e.review ? ` · ${REVIEWED[e.review]}` : ''}${e.attempts > 1 ? ` · ${plural(e.attempts, 'try', 'tries')}` : ''}</p>
${e.model ? `<p class="muted">${tokens(e)}</p>` : ''}
</li>`;
}

export function itemPage(data: {
  now: number;
  item: AdminItem;
  readable: boolean;
  /** Claude may evaluate it: public, blocked, or private items are evaluated too. */
  sendable: boolean;
  evaluations: Evaluation[];
  decisions: Decision[];
  /** An open report about it. */
  report: string | null;
  waiting: Waiting;
  form: DecisionForm;
  error: string | null;
  done: string | undefined;
}): string {
  const { item, evaluations } = data;
  const path = itemPath(item.type, item.id);
  const pending = evaluations.find(
    (e) => (e.outcome === 'flagged' || e.outcome === 'blocked') && e.reviewedAt === null,
  );
  const inProgress = evaluations.some((e) => e.state === 'queued' || e.state === 'running');
  const suggested = data.form.explanation || pending?.reason || '';
  const reasons = (id: string) =>
    `<label for="${id}">Reasons <span class="optional">the author reads this</span></label>
<textarea id="${id}" name="explanation" rows="6" required maxlength="5000">${esc(suggested)}</textarea>`;
  const button = (action: string, label: string, quiet = true) =>
    `<form method="post" action="${path}/${action}"><button class="button${quiet ? ' button-quiet' : ''}" type="submit">${label}</button></form>`;
  const blockForm = `<form class="form" method="post" action="${path}/decide">
<input type="hidden" name="action" value="restrict"><input type="hidden" name="ground" value="terms">
${reasons('block-reasons')}
<p><button class="button" type="submit">Block it</button></p>
</form>`;
  const unblockForm = `<form class="form" method="post" action="${path}/decide">
<input type="hidden" name="action" value="reverse">
<label for="unblock-reasons">Why it is fine <span class="optional">the author reads this</span></label>
<textarea id="unblock-reasons" name="explanation" rows="3" required maxlength="5000">We reviewed it again: it follows the content rules.</textarea>
<p><button class="button button-quiet" type="submit">Unblock it</button></p>
</form>`;
  const main =
    item.status !== 'active'
      ? `${pending?.outcome === 'blocked' ? `<p>It was blocked automatically. Is that right?</p><div class="actions">${button('confirm', 'Keep it blocked', false)}</div>` : '<p>It is blocked: nobody but its author can open it.</p>'}
<details class="fold"><summary>Unblock it</summary>${unblockForm}</details>`
      : pending
        ? `${blockForm}<div class="actions">${button('approve', 'Nothing wrong')}</div>`
        : `<details class="fold"><summary>Block it</summary>${blockForm}</details>`;
  const history = data.decisions
    .map(
      (d) =>
        `<li class="step"><p><strong>${esc(ACTIONS[d.action])}</strong></p><p>${esc(d.explanation)}</p><p class="muted">${dateOf(d.createdAt)} · ${d.automated ? `automatically${d.confirmedAt ? ', then confirmed by an admin' : ''}` : 'by an admin'}${d.reportBased ? ' · after a report' : ''}</p></li>`,
    )
    .join('');
  return adminPage(
    data.readable ? item.title : `Private ${item.type}`,
    null,
    data.waiting,
    `<p class="crumb"><a href="${pending ? '/admin/review' : '/admin/content'}">${pending ? 'Review' : 'Content'}</a></p>
<h1>${esc(data.readable ? item.title : `Private ${item.type}`)}</h1>
${doneNote(data.done)}
${data.error ? `<p class="alert" role="alert">${esc(data.error)}</p>` : ''}
<p class="item-facts">${item.status === 'active' ? visibilityTag(item.visibility as 'private') || '<span class="tag">Private</span>' : '<span class="tag tag-alert">Blocked</span>'} ${kindOf(item.type)} by <a href="/admin/authors/${esc(item.ownerUid)}">${by(item.author)}</a> · changed ${dateOf(item.updatedAt)}${item.visibility === 'private' ? '' : ` · <a href="/${item.type === 'skill' ? 's' : 'p'}/${esc(item.id)}">open its page</a>`}</p>
<div class="admin-split">
<div>
${
  data.readable
    ? `<div class="preview">${item.description ? `<p>${esc(item.description)}</p>` : ''}
<pre class="prompt-body">${esc(item.body)}</pre>${item.tags.length ? `<p class="muted">Tags: ${esc(item.tags.join(', '))}</p>` : ''}</div>`
    : '<p class="empty">This is private, and nobody reported or flagged it, so its text isn’t shown to admins.</p>'
}
<section class="admin-section" aria-labelledby="evaluations-title"${inProgress ? ' data-live="4"' : ''}>
<h2 id="evaluations-title">What Claude said</h2>
${evaluations.length ? `<ol class="history">${evaluations.map((e) => evaluationEntry(e, data.now, data.readable)).join('')}</ol>` : '<p class="empty">Not evaluated yet.</p>'}
${inProgress || !data.sendable ? '' : button('evaluate', evaluations.length ? 'Evaluate again' : 'Evaluate it')}
</section>
${history ? `<section class="admin-section" aria-labelledby="decisions-title"><h2 id="decisions-title">Decisions</h2><ol class="history">${history}</ol></section>` : ''}
</div>
<aside class="admin-aside" aria-labelledby="decide-title">
<h2 id="decide-title">Decide</h2>
${data.report ? `<p>Someone also reported this. <a href="/admin/messages/${esc(data.report)}">Decide on the report</a> instead, so they get an answer.</p>` : ''}
${main}
<details class="fold"${data.form.action ? ' open' : ''}><summary>Other decisions</summary>
${decisionForm(`${path}/decide`, data.form, ['restrict', 'remove', 'suspend', 'threat'], suggested)}
</details>
${data.form.action === 'threat' || pending?.categories.includes('threat') || data.decisions[0]?.action === 'threat' ? THREAT_PROCEDURE : ''}
</aside>
</div>`,
  );
}

// ---- Content and authors ---------------------------------------------------------------------------------

function itemRow(item: AdminItemSummary): string {
  return `<li><a href="${itemPath(item.type, item.id)}"><span class="item-title">${esc(item.title)}</span>
<span class="item-meta">${item.status === 'active' ? visibilityTag(item.visibility as 'users') : `<span class="tag tag-alert">${item.status === 'removed' ? 'Removed' : 'Blocked'}</span>`} ${kindOf(item.type)} by ${by(item.author)} · changed ${dateOf(item.updatedAt)}</span></a></li>`;
}

export function contentList(
  items: AdminItemSummary[],
  filter: ContentFilter,
  query: string,
  waiting: Waiting,
): string {
  const chip = (f: ContentFilter, label: string) =>
    `<a href="/admin/content${f === 'public' ? '' : `?show=${f}`}"${f === filter ? ' aria-current="true"' : ''}>${label}</a>`;
  return adminPage(
    'Content',
    'content',
    waiting,
    `<h1>Content</h1>
<form class="search" method="get" action="/admin/content" role="search">
${filter === 'public' ? '' : `<input type="hidden" name="show" value="${filter}">`}
<label for="q">Find by words, an address, an ID, or an author’s @handle</label>
<div class="search-row"><input id="q" name="q" type="search" value="${esc(query)}" maxlength="300"><button class="button button-quiet" type="submit">Search</button></div>
</form>
<nav class="chips" aria-label="Which content">${chip('public', 'Public')}${chip('blocked', 'Blocked')}</nav>
${items.length ? `<ul class="list">${items.map(itemRow).join('')}</ul>` : `<p class="empty">${query ? 'Nothing matches.' : filter === 'blocked' ? 'Nothing is blocked.' : 'Nothing is public yet.'}</p>`}
<p class="muted">Private items aren’t listed. An admin reads one only when someone reported it or Claude flagged it.</p>`,
  );
}

export function authorPage(
  author: Author,
  decisions: Decision[],
  waiting: Waiting,
  now: number,
  error: string | null,
  done: string | undefined,
): string {
  const suspended = author.suspendedUntil !== null && author.suspendedUntil > now;
  const path = `/admin/authors/${esc(author.uid)}/decide`;
  return adminPage(
    author.handle ? `@${author.handle}` : 'Author without a handle',
    null,
    waiting,
    `<p class="crumb"><a href="/admin/content">Content</a></p>
<h1>${author.handle ? `@${esc(author.handle)}` : 'Author without a handle'}</h1>
${doneNote(done)}
${error ? `<p class="alert" role="alert">${esc(error)}</p>` : ''}
<p class="item-facts">${suspended ? `<span class="tag tag-alert">Publishing suspended until ${esc(when(author.suspendedUntil ?? 0).slice(0, 10))}</span> ` : ''}${plural(author.prompts, 'prompt')}, ${plural(author.skills, 'skill')} · flagged ${String(author.flagged)}, blocked automatically ${String(author.blocked)}</p>
<div class="admin-split">
<div>
<h2>Public or blocked</h2>
${author.items.length ? `<ul class="list">${author.items.map(itemRow).join('')}</ul>` : '<p class="empty">Nothing of theirs is public or blocked.</p>'}
${decisions.length ? `<section class="admin-section"><h2>Decisions about them</h2>${decisionRows(decisions)}</section>` : ''}
</div>
<aside class="admin-aside" aria-labelledby="decide-title">
<h2 id="decide-title">Publishing</h2>
${
  suspended
    ? `<form class="form" method="post" action="${path}"><input type="hidden" name="action" value="reverse">
<label for="explanation">Why it ends early <span class="optional">they read this</span></label>
<textarea id="explanation" name="explanation" rows="4" required maxlength="5000"></textarea>
<p><button class="button button-quiet" type="submit">Lift the suspension</button></p></form>`
    : `<form class="form" method="post" action="${path}"><input type="hidden" name="action" value="suspend"><input type="hidden" name="ground" value="terms">
<p class="hint">They keep their account and their items, but can’t make anything public. What is public stays public.</p>
<label for="suspendDays">Days</label>
<input id="suspendDays" name="suspendDays" type="number" min="1" max="365" value="30" required>
<label for="explanation">Reasons <span class="optional">they read this</span></label>
<textarea id="explanation" name="explanation" rows="5" required maxlength="5000"></textarea>
<p><button class="button button-danger" type="submit">Suspend publishing</button></p></form>`
}
</aside>
</div>`,
  );
}

// ---- Messages -------------------------------------------------------------------------------------------

export function messageList(
  messages: Message[],
  open: boolean,
  waiting: Waiting,
  done: string | undefined,
): string {
  return adminPage(
    'Messages',
    'messages',
    waiting,
    `<h1>Messages</h1>
${doneNote(done)}
<p class="lede">Reports, contests and messages, ${open ? 'oldest first. Reports need a decision without undue delay' : 'most recent first'}.</p>
<nav class="chips" aria-label="Which messages"><a href="/admin/messages"${open ? ' aria-current="true"' : ''}>Open</a><a href="/admin/messages?closed=1"${open ? '' : ' aria-current="true"'}>Closed</a></nav>
${messages.length ? `<ul class="list">${messages.map(messageRow).join('')}</ul>` : `<p class="empty">${open ? 'Nothing open. New reports, contests and contact messages appear here.' : 'Nothing closed yet.'}</p>`}`,
  );
}

// ---- Log -----------------------------------------------------------------------------------------------

function decisionRows(decisions: Decision[]): string {
  const row = (d: Decision) => {
    const inner = `<span class="item-title">${esc(d.contentTitle ?? (d.contentType === 'account' ? 'An account' : 'No content'))}</span>
<span class="item-meta">${d.automated ? `<span class="tag tag-info">${d.confirmedAt ? 'Automatic, confirmed' : 'Automatic'}</span> ` : ''}${esc(ACTIONS[d.action])} · ${dateOf(d.createdAt)}</span>
<span class="item-text">${esc(d.explanation)}</span>`;
    return d.contentType === 'prompt' || d.contentType === 'skill'
      ? `<li><a href="${itemPath(d.contentType, d.contentId ?? '')}">${inner}</a></li>`
      : `<li><div class="row">${inner}</div></li>`;
  };
  return `<ul class="list">${decisions.map(row).join('')}</ul>`;
}

const EVENT: Record<string, string> = {
  'evaluation.blocked': 'Claude’s evaluation blocked an item',
  'admin.decided': 'Decided',
  'admin.approved': 'Found nothing wrong',
  'admin.confirmed': 'Confirmed an automatic block',
  'admin.evaluation_requested': 'Asked for an evaluation',
  'admin.message_closed': 'Closed a message',
  'admin.private_viewed': 'Opened a private item that was reported or flagged',
  'admin.settings_changed': 'Changed settings',
};

export function logPage(
  view: 'decisions' | 'activity',
  decisions: Decision[],
  activity: Activity[],
  waiting: Waiting,
): string {
  const chip = (v: string, label: string) =>
    `<a href="/admin/log${v === 'decisions' ? '' : `?show=${v}`}"${v === view ? ' aria-current="true"' : ''}>${label}</a>`;
  const detail = (a: Activity) =>
    Object.entries(a.detail)
      .map(([key, value]) =>
        key === 'prompt' || key === 'skill'
          ? `<a href="${itemPath(key, String(value))}">the ${key}</a>`
          : key === 'message'
            ? `<a href="/admin/messages/${esc(String(value))}">the message</a>`
            : key === 'decision'
              ? ''
              : esc(`${key}: ${String(value)}`),
      )
      .filter(Boolean)
      .join(', ');
  const rows = activity
    .map(
      (a) =>
        `<tr><td>${dateOf(a.at)}</td><td>${a.uid ? (a.handle ? `@${esc(a.handle)}` : `<code>${esc(a.uid.slice(0, 8))}</code>`) : 'Automatic'}</td><td>${esc(EVENT[a.event] ?? a.event)}${detail(a) ? `: ${detail(a)}` : ''}</td></tr>`,
    )
    .join('');
  return adminPage(
    'Log',
    'log',
    waiting,
    `<h1>Log</h1>
<nav class="chips" aria-label="Which log">${chip('decisions', 'Decisions')}${chip('activity', 'Who did what')}</nav>
${
  view === 'decisions'
    ? `<p class="lede">Every decision with its reasons, kept for about 6 months.</p>${decisions.length ? decisionRows(decisions) : '<p class="empty">No decisions yet.</p>'}`
    : `<p class="lede">What admins did and what was blocked automatically, kept for 90 days.</p>${activity.length ? `<div class="table-wrap" tabindex="0" role="region" aria-label="Activity"><table class="table"><thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">What</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="empty">Nothing yet.</p>'}`
}`,
  );
}

// ---- Settings --------------------------------------------------------------------------------------------

export function settingsPage(data: {
  waiting: Waiting;
  settings: EvaluationSettings;
  counts: EvaluationCounts;
  usedToday: number;
  month: { runs: number; input: number; output: number };
  emailReporters: boolean;
  testResult: string | null;
  error: string | null;
  done: string | undefined;
}): string {
  const s = data.settings;
  const check = (name: string, on: boolean, title: string, hint: string) =>
    `<label class="choice"><input type="checkbox" name="${name}" value="on"${on ? ' checked' : ''}><span><strong>${title}</strong><br><span class="hint">${hint}</span></span></label>`;
  return adminPage(
    'Settings',
    'settings',
    data.waiting,
    `<h1>Settings</h1>
${doneNote(data.done)}
${data.error ? `<p class="alert" role="alert">${esc(data.error)}</p>` : ''}
<section aria-labelledby="evaluation-title">
<h2 id="evaluation-title">Evaluation by Claude</h2>
${evaluationStatus(s, data.counts, data.usedToday)}
<p class="muted">Last 30 days: ${plural(data.month.runs, 'evaluation')}, ${(data.month.input + data.month.output).toLocaleString('en')} tokens, about $${costOf(s.model, data.month.input, data.month.output).toFixed(2)} at the chosen model’s price.</p>
<form class="form" method="post" action="/admin/settings/evaluation">
${check('evaluate', !s.paused, 'Evaluate prompts and skills', 'Each time one is made public, and each time a public one changes.')}
${check('private', s.private, 'Also private ones', 'Sends the text of private prompts and skills to Anthropic. The privacy policy says they aren’t sent, so it must change first.')}
<label class="choice"><input type="checkbox" name="published" value="yes"><span>The published privacy policy covers private ones <span class="optional">needed to turn them on</span></span></label>
${check('block', s.block, 'Block at once what Claude is sure breaks the rules', 'Nobody but its author can open it, the author gets the reasons, and it waits under Review. Off: Claude only flags, and an admin blocks.')}
<label for="model">Model</label>
<select id="model" name="model">${(Object.keys(MODELS) as ModelId[]).map((m) => `<option value="${m}"${m === s.model ? ' selected' : ''}>${MODELS[m].name} · $${String(MODELS[m].input)} in, $${String(MODELS[m].output)} out per million tokens</option>`).join('')}</select>
<label for="perDay">Evaluations a day, at most</label>
<input id="perDay" name="perDay" type="number" min="0" max="${String(EVALUATION_LIMITS.perDayMax)}" value="${String(s.perDay)}" required>
<p class="hint">At most ${String(EVALUATION_LIMITS.perAuthorPerDay)} a day per author. The rest waits for the next day.</p>
<p><button class="button" type="submit">Save</button></p>
</form>
</section>
<section class="admin-section" aria-labelledby="settings-title">
<h2 id="settings-title">Emails to reporters</h2>
<form class="form" method="post" action="/admin/settings">
<label class="choice"><input type="checkbox" name="emailReporters" value="on"${data.emailReporters ? ' checked' : ''}> Email reporters a confirmation of receipt and the decision, from noreply@promptshare.cc</label>
<p class="hint">Before turning this on: enable the Cloudflare Workers Paid plan and onboard promptshare.cc in Email Service → Email Sending. Off: you send the decision yourself from the report’s page.</p>
<p><button class="button button-quiet" type="submit">Save</button></p>
</form>
${
  data.emailReporters
    ? `<form class="inline-form" method="post" action="/admin/settings/test">
<label for="testTo">Send a test email</label>
<div class="search-row"><input id="testTo" name="to" type="email" required placeholder="an address that isn’t yours, to test sending to anyone"><button class="button button-quiet" type="submit">Send test</button></div>
</form>
${data.testResult ? `<p class="${data.testResult.startsWith('Sent') ? 'muted' : 'alert'}" role="status">${esc(data.testResult)}</p>` : ''}
<p class="hint">If sending fails, reporters still see their confirmation on the page, and each report’s page offers the decision email for you to send, as when this is off.</p>`
    : ''
}
</section>
<section class="admin-section" aria-labelledby="people-title">
<h2 id="people-title">Who is an admin</h2>
<p>2earl’s owner and admins, with a second factor from the last 15 minutes. The owner names them on <a href="https://login.2earl.com/admin/team">login.2earl.com</a>; taking the role away works at once here too.</p>
</section>`,
  );
}

/** A form sent after the second factor ran out: the text typed must not be lost. */
export function confirmAgain(): string {
  return layout(
    'Confirm it’s you',
    `<section class="notice-page" translate="no"><h1>Confirm it’s you</h1><p>Nothing was saved: your second factor is older than 15 minutes. <a href="/signin?admin=1&amp;return=%2Fadmin" target="_blank" rel="noopener">Confirm it in a new tab</a>, then go back here and send the form again. What you typed is still there.</p></section>`,
    { signedIn: true },
    '/admin',
  );
}

// ---- One message, and deciding ------------------------------------------------------------------------------

/** The full decision form; `explanation` fills in the reasons. */
function decisionForm(
  action: string,
  form: DecisionForm,
  actions: readonly Action[],
  explanation = form.explanation,
): string {
  const options = actions
    .map(
      (a) =>
        `<label class="choice"><input type="radio" name="action" value="${a}"${form.action === a ? ' checked' : ''} required> ${esc(ACTIONS[a])}</label>`,
    )
    .join('');
  return `<form class="form" method="post" action="${action}">
<fieldset><legend>Decision</legend>${options}</fieldset>
<fieldset><legend>Ground</legend>
<label class="choice"><input type="radio" name="ground" value="illegal"${form.ground === 'illegal' ? ' checked' : ''}> Illegal content</label>
<label class="choice"><input type="radio" name="ground" value="terms"${form.ground === 'terms' ? ' checked' : ''}> Against the terms of use</label>
</fieldset>
<label for="law">Law it breaks <span class="optional">for illegal content, e.g. § 186 StGB</span></label>
<input id="law" name="law" maxlength="300" value="${esc(form.law)}">
<label for="suspendDays">Suspension in days <span class="optional">for a suspension</span></label>
<input id="suspendDays" name="suspendDays" type="number" min="1" max="365" value="${esc(form.suspendDays)}">
<label for="explanation">Statement of reasons <span class="optional">the author reads this: facts, and why they lead to the decision</span></label>
<textarea id="explanation" name="explanation" rows="6" required maxlength="5000">${esc(explanation)}</textarea>
<p><button class="button" type="submit">Decide</button></p>
</form>`;
}

export interface DecisionForm {
  action: string;
  ground: string;
  law: string;
  explanation: string;
  suspendDays: string;
}

function contentBlock(content: ReportedContent | null): string {
  if (!content)
    return '<p class="alert">The link doesn’t point at a prompt or session entry on Prompt Share, or the content no longer exists.</p>';
  if (content.type === 'prompt' || content.type === 'skill') {
    return `<div class="preview"><h2>${esc(content.title)}</h2>
<p class="muted">${content.type === 'skill' ? 'Skill' : 'Prompt'} by ${content.ownerHandle ? `@${esc(content.ownerHandle)}` : 'a user without a handle'} · ${esc(content.visibility)} · ${esc(content.status)} · <a href="${itemPath(content.type, content.id)}">all about it</a></p>
<pre class="prompt-body">${esc(content.body)}</pre></div>`;
  }
  if (content.type === 'account')
    return `<p><a href="/admin/authors/${esc(content.ownerUid)}">${content.ownerHandle ? `@${esc(content.ownerHandle)}` : 'A user without a handle'}</a>, the account itself.</p>`;
  return `<div class="preview"><h2>Entry in “${esc(content.sessionTitle)}”</h2>
<p class="muted">By ${content.authorHandle ? `@${esc(content.authorHandle)}` : 'a member without a handle'}${content.removed ? ' · removed' : ''}</p>
<pre class="prompt-body">${esc(content.text)}</pre></div>`;
}

/** Art. 16(5): the reporter is told the decision, automatically or by the owner's own email. */
function reporterNotice(message: Message, decision: Decision): string {
  if (!message.email) return '<p class="muted">The reporter gave no email address.</p>';
  if (message.decisionSentAt) {
    return `<p class="muted">The decision was emailed to the reporter automatically, ${esc(when(message.decisionSentAt))}.</p>`;
  }
  const subject = 'Our decision on your report';
  const body = decisionText(message, decision);
  const href = `mailto:${encodeURIComponent(message.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  // A browser without a mail app ignores a mailto: link silently, and a page can't detect that.
  // So the whole email is also here to copy.
  return `<h3>Email to the reporter</h3>
<p class="muted">Required by the DSA (Art. 16(5)). Send it from your own mailbox: open it in your mail app or, if nothing opens, copy it.</p>
<p><a class="button button-quiet" href="${esc(href)}">Open in your mail app</a></p>
<p class="copy-label">To</p>
${copyRow(message.email)}
<p class="copy-label">Subject</p>
${copyRow(subject)}
<div data-copy-box><p class="copy-label">Text</p>
<pre class="prompt-body" data-copy-text>${esc(body)}</pre>
<p><button class="button button-quiet button-small" type="button" data-copy aria-live="polite" hidden>Copy</button><output data-copy-done hidden>Copied</output></p></div>`;
}

export function adminMessage(
  message: Message,
  content: ReportedContent | null,
  decision: Decision | null,
  contested: Decision | null,
  form: DecisionForm,
  error: string | null,
  waiting: Waiting,
): string {
  const details = `<dl class="details">
<dt>Received</dt><dd>${esc(when(message.createdAt))}</dd>
${message.name ? `<dt>Name</dt><dd>${esc(message.name)}</dd>` : ''}
${message.email ? `<dt>Email</dt><dd><a href="mailto:${esc(message.email)}">${esc(message.email)}</a></dd>` : ''}
${message.contentUrl ? `<dt>Content</dt><dd><code>${esc(message.contentUrl)}</code></dd>` : ''}
${message.category ? `<dt>Reason</dt><dd>${esc(categoryLabel(message.category))}</dd>` : ''}
${message.kind === 'report' ? `<dt>Good faith</dt><dd>${message.goodFaith ? 'Confirmed' : 'Not confirmed'}</dd>` : ''}
<dt>Emailed to you</dt><dd>${message.notifiedAt ? 'Yes' : 'No'}</dd>
${message.kind === 'report' && message.email ? `<dt>Receipt to reporter</dt><dd>${message.receiptSentAt ? 'Emailed automatically' : 'Not emailed'}</dd>` : ''}
</dl>`;
  const actions = (Object.keys(ACTIONS) as Action[]).filter(
    (a) => message.kind === 'appeal' || a !== 'reverse',
  );
  const decideForm =
    message.closedAt === null && message.kind !== 'contact'
      ? decisionForm(`/admin/messages/${esc(message.id)}/decide`, form, actions)
      : '';
  const closeForm =
    message.closedAt === null
      ? `<form method="post" action="/admin/messages/${esc(message.id)}/close"><button class="button button-quiet" type="submit">${message.kind === 'contact' ? 'Mark answered' : 'Close without a decision'}</button></form>`
      : `<p class="muted">Closed ${esc(when(message.closedAt))}.</p>`;
  return adminPage(
    KIND_LABEL[message.kind],
    'messages',
    waiting,
    `<p class="crumb"><a href="/admin/messages">Messages</a></p>
<h1>${KIND_LABEL[message.kind]}</h1>
${error ? `<p class="alert" role="alert">${esc(error)}</p>` : ''}
${details}
<h2>${message.kind === 'appeal' ? 'Their objection' : 'Message'}</h2>
<pre class="prompt-body">${esc(message.body)}</pre>
${contested ? `<h2>The decision contested</h2><p><strong>${esc(ACTIONS[contested.action])}</strong> · ${esc(when(contested.createdAt))}</p><pre class="prompt-body">${esc(contested.explanation)}</pre>` : ''}
${message.kind !== 'contact' ? `<h2>The content</h2>${contentBlock(content)}` : ''}
${form.action === 'threat' || decision?.action === 'threat' ? THREAT_PROCEDURE : ''}
${decision ? `<h2>Decision</h2><p><strong>${esc(ACTIONS[decision.action])}</strong> · ${esc(when(decision.createdAt))}</p><pre class="prompt-body">${esc(decision.explanation)}</pre>${message.kind === 'report' ? reporterNotice(message, decision) : ''}` : ''}
${decideForm}
<div class="danger-zone">${closeForm}</div>`,
  );
}

const THREAT_PROCEDURE = `<div class="alert"><p><strong>Threat to life or safety (DSA Art. 18).</strong> Inform the police at once: the online reporting portal of the police of the German state concerned, or 110 if it is urgent. If it isn’t clear which country is concerned: the German authorities, or Europol. The content is kept as evidence until they have it.</p></div>`;

// ---- System (DESIGN §8c) ----------------------------------------------------------------------------

const HEALTH_TAG = {
  ok: 'tag-good',
  working: 'tag-info tag-live',
  trouble: 'tag-alert',
  off: 'tag-wait',
} as const;
const HEALTH_WORD = { ok: 'Working', working: 'Busy', trouble: 'Trouble', off: 'Off' } as const;

/** A duration in words: 45 s, 3 min, 2 h. */
function span(seconds: number): string {
  if (seconds < 90) return `${String(Math.max(0, Math.round(seconds)))} s`;
  if (seconds < 90 * 60) return `${String(Math.round(seconds / 60))} min`;
  if (seconds < 48 * 3600) return `${String(Math.round(seconds / 3600))} h`;
  return `${String(Math.round(seconds / 86400))} days`;
}

const row = (label: string, value: string) =>
  `<tr><th scope="row">${label}</th><td>${value}</td></tr>`;
const table = (caption: string, rows: string[]) =>
  `<div class="table-wrap"><table class="table system-table"><caption class="visually-hidden">${caption}</caption><tbody>${rows.join('')}</tbody></table></div>`;
const ok = (good: boolean, yes = 'yes', no = 'no') =>
  `<span class="tag ${good ? 'tag-good' : 'tag-alert'}">${good ? yes : no}</span>`;

/** A scheduled job's last run, and whether that is later than it should be. */
function heartbeat(at: number | null, now: number, every: number): string {
  if (at === null)
    return '<span class="tag tag-wait">not seen yet</span> (noted since this version)';
  const late = now - at > every * 3;
  return `${late ? '<span class="tag tag-alert">late</span> ' : ''}${dateOf(at)} (${span(now - at)} ago)`;
}

function runLine(run: SystemReport['search']['lastOk']): string {
  if (!run) return 'none yet';
  return run.ok
    ? `${dateOf(run.at)}: ${plural(run.items, 'item')} (${String(run.upserted)} written, ${String(run.deleted)} removed) in ${String(run.ms)} ms`
    : `${dateOf(run.at)}: ${plural(run.items, 'item')}, <code>${esc(run.error)}</code> after ${String(run.ms)} ms`;
}

function queueRow(item: QueuedItem, now: number): string {
  const what = item.title
    ? `<a href="${itemPath(item.kind, item.id)}">${esc(item.title)}</a>`
    : item.exists
      ? `<a href="${itemPath(item.kind, item.id)}">private ${item.kind}</a>`
      : `deleted ${item.kind}`;
  const when = item.nextAt > now ? `tries again in ${span(item.nextAt - now)}` : 'next run';
  return `<tr><td>${what}<br><code class="muted">${esc(item.id)}</code></td><td>${dateOf(item.queuedAt)}</td><td>${String(item.attempts)}</td><td>${when}</td><td>${item.error ? `<code>${esc(item.error)}</code>` : '—'}</td></tr>`;
}

function probeSection(query: string, result: Probe | null, minScore: number): string {
  const form = `<form class="search" method="get" action="/admin/system#probe" role="search">
<label for="probe-q">Try a search: what the index answers, with each match’s similarity</label>
<div class="search-row"><input id="probe-q" name="q" type="search" value="${esc(query)}" maxlength="200"><button class="button button-quiet" type="submit">Try</button></div>
<p class="hint">Not noted anywhere. Titles only of public items. Matches at ${minScore.toFixed(2)} or more are shown to people.</p>
</form>`;
  if (!result) return form;
  if (!result.ok)
    return `${form}<p class="alert" role="alert">Failed after ${String(result.embedMs + result.queryMs)} ms: <code>${esc(result.error ?? '')}</code></p>`;
  const rows = result.matches
    .map(
      (m) =>
        `<tr${m.kept ? '' : ' class="muted"'}><td><strong>${m.score.toFixed(3)}</strong></td><td>${m.kept ? '<span class="tag tag-good">shown</span>' : '<span class="tag">below the cut</span>'}</td><td>${m.kind}</td><td>${m.title ? `<a href="${itemPath(m.kind, m.id)}">${esc(m.title)}</a>` : `<a href="${itemPath(m.kind, m.id)}">${m.public ? 'public' : 'private'} ${m.kind}</a>`}</td></tr>`,
    )
    .join('');
  return `${form}
<p class="muted">Embedding ${String(result.embedMs)} ms, index ${String(result.queryMs)} ms, ${plural(result.matches.length, 'match', 'matches')}.</p>
${result.matches.length ? `<div class="table-wrap"><table class="table"><thead><tr><th scope="col">Similarity</th><th scope="col">Shown?</th><th scope="col">Kind</th><th scope="col">Item</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="empty">The index has nothing for this.</p>'}`;
}

const SYSTEM_DONE: Record<string, string> = {
  retried: 'Failed items will be tried at the next run.',
  requeued:
    'Every prompt and skill is queued again; the vectors are rebuilt over the next minutes.',
};

export function systemPage(data: {
  waiting: Waiting;
  report: SystemReport;
  queue: QueuedItem[];
  query: string;
  probe: Probe | null;
  done: string | null;
  ran: string | null;
}): string {
  const r = data.report;
  const s = r.search;
  const health = searchHealth(r);
  const items = s.items.prompts + s.items.skills;
  const vectors = s.index?.vectors ?? null;
  const done = data.ran ?? (data.done ? (SYSTEM_DONE[data.done] ?? null) : null);
  return adminPage(
    'System',
    'system',
    data.waiting,
    `<h1>System</h1>
${done ? `<p class="done-note" role="status">${esc(done)}</p>` : ''}
<div data-live="10">
<p class="admin-status"><span class="tag ${HEALTH_TAG[health.state]}">${HEALTH_WORD[health.state]}</span> Search by meaning: ${esc(health.text)}.</p>
<nav class="stats" aria-label="Search index">
<a href="#queue"><strong>${s.queue.waiting.toLocaleString('en')}</strong><span>waiting to be indexed</span></a>
<a href="#queue"${s.queue.failing ? ' class="stat-alert"' : ''}><strong>${s.queue.failing.toLocaleString('en')}</strong><span>failed, trying again</span></a>
<a href="#index"><strong>${vectors === null ? '?' : vectors.toLocaleString('en')}</strong><span>vectors in the index</span></a>
<a href="#index"><strong>${items.toLocaleString('en')}</strong><span>prompts and skills</span></a>
</nav>

<section class="admin-section" aria-labelledby="index-title" id="index">
<h2 id="index-title">Search index</h2>
${table('Search index', [
  row('Workers AI and Vectorize bound', ok(r.bindings.ai && r.bindings.index)),
  row(
    'Index answers',
    s.index === null
      ? '—'
      : s.index.ok
        ? `${ok(true)} in ${String(s.index.ms)} ms`
        : `${ok(false)} <code>${esc(s.index.error ?? '')}</code>`,
  ),
  row(
    'Vectors',
    vectors === null
      ? '—'
      : `${vectors.toLocaleString('en')} of ${items.toLocaleString('en')} items${vectors < items - s.queue.waiting ? ' <span class="tag tag-wait">fewer than expected</span>' : ''}`,
  ),
  row(
    'Writes applied up to',
    s.index?.processedAt
      ? `${esc(s.index.processedAt.replace('T', ' ').slice(0, 19))} UTC <span class="muted">Vectorize applies writes a few seconds to minutes after they are sent</span>`
      : '—',
  ),
  row(
    'Index',
    `<code>${esc(s.config.index)}</code>, ${String(s.index?.dimensions ?? s.config.dimensions)} dimensions, cosine`,
  ),
  row('Model', `<code>${esc(s.config.model)}</code>`),
  row(
    'Settings',
    `${String(s.config.perRun)} items per minute · shown from similarity ${s.config.minScore.toFixed(2)} · ${String(s.config.topK)} matches per filter · first ${String(s.config.window)} results merged with words · ${String(s.config.textChars)} characters per item`,
  ),
])}
</section>

<section class="admin-section" aria-labelledby="runs-title">
<h2 id="runs-title">Indexing and searches</h2>
${table('Indexing and searches', [
  row('Last successful run', runLine(s.lastOk)),
  row(
    'Last failed run',
    s.lastFailed
      ? `${s.lastOk && s.lastOk.at > s.lastFailed.at ? '' : '<span class="tag tag-alert">latest</span> '}${runLine(s.lastFailed)}`
      : 'none',
  ),
  row(
    'Last search by meaning',
    s.lastSearch === null
      ? 'none yet'
      : s.lastSearch.ok
        ? `${dateOf(s.lastSearch.at)}: ${plural(s.lastSearch.matches, 'match', 'matches')}, best similarity ${s.lastSearch.top.toFixed(3)} <span class="muted">(noted at most hourly, and after every failure)</span>`
        : `${dateOf(s.lastSearch.at)}: <span class="tag tag-alert">fell back to words</span> <code>${esc(s.lastSearch.error)}</code>`,
  ),
])}
</section>

<section class="admin-section" aria-labelledby="queue-title" id="queue">
<h2 id="queue-title">Queue</h2>
<p>${
      s.queue.waiting === 0
        ? 'Nothing waits: every change is in the index.'
        : `${plural(s.queue.waiting, 'item')} waiting, ${String(s.queue.due)} due at the next run${s.queue.oldestQueuedAt ? `, the oldest for ${span(r.now - s.queue.oldestQueuedAt)}` : ''}.${s.queue.nextRetryAt ? ` Next retry in ${span(s.queue.nextRetryAt - r.now)}.` : ''}${s.queue.maxAttempts ? ` Most attempts: ${String(s.queue.maxAttempts)}.` : ''}`
    }${s.queue.topError ? ` Most frequent error: <code>${esc(s.queue.topError)}</code>` : ''}</p>
${
  data.queue.length
    ? `<div class="table-wrap"><table class="table"><thead><tr><th scope="col">Item</th><th scope="col">Queued</th><th scope="col">Attempts</th><th scope="col">When</th><th scope="col">Last error</th></tr></thead><tbody>${data.queue.map((q) => queueRow(q, r.now)).join('')}</tbody></table></div>${s.queue.waiting > data.queue.length ? `<p class="muted">The first ${String(data.queue.length)} of ${String(s.queue.waiting)}.</p>` : ''}`
    : ''
}
</section>
</div>

<section class="admin-section" aria-labelledby="actions-title">
<h2 id="actions-title">Actions</h2>
<div class="toolbar">
<form method="post" action="/admin/system/search/run"><button class="button" type="submit">Index the next ${String(s.config.perRun)} now</button></form>
<form method="post" action="/admin/system/search/retry"><button class="button button-quiet" type="submit"${s.queue.failing ? '' : ' disabled'}>Retry failed items now</button></form>
<form method="post" action="/admin/system/search/reindex"><button class="button button-quiet" type="submit">Rebuild every vector</button></form>
</div>
<p class="hint">Rebuilding queues every prompt and skill again (after a model change, or if the index lost vectors). It costs one embedding per item.</p>
</section>

<section class="admin-section" aria-labelledby="probe-title" id="probe">
<h2 id="probe-title">Try a search</h2>
${probeSection(data.query, data.probe, s.config.minScore)}
</section>

<section class="admin-section" aria-labelledby="worker-title">
<h2 id="worker-title">Worker</h2>
${table('Worker', [
  row(
    'Version',
    r.deployment.id
      ? `<code>${esc(r.deployment.id)}</code>${r.deployment.tag ? ` · ${esc(r.deployment.tag)}` : ''}`
      : '—',
  ),
  row(
    'Deployed',
    r.deployment.timestamp
      ? `${esc(r.deployment.timestamp.replace('T', ' ').slice(0, 19))} UTC`
      : '—',
  ),
  row(
    'Every-minute job (evaluations, search index, reminders)',
    heartbeat(r.heartbeats.minute, r.now, 60),
  ),
  row('Daily job (clean-up, 03:53 UTC)', heartbeat(r.heartbeats.daily, r.now, 86_400)),
  row('Claude API key (evaluations)', ok(r.bindings.claudeKey, 'set', 'missing')),
  row('Email to the owner (<code>CONTACT_TO</code>)', ok(r.bindings.mail, 'set', 'missing')),
])}
</section>

<section class="admin-section" aria-labelledby="db-title">
<h2 id="db-title">Database</h2>
${table('Database', [
  row(
    'Size',
    r.database.bytes === null ? '—' : `${(r.database.bytes / 1024 / 1024).toFixed(2)} MB`,
  ),
  ...Object.entries(r.database.rows).map(([name, n]) =>
    row(`<code>${esc(name)}</code>`, n.toLocaleString('en')),
  ),
])}
</section>`,
  );
}
