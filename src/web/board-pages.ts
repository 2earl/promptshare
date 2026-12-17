import {
  FEEDBACK_LIMITS,
  FEEDBACK_STATUSES,
  isClosed,
  type FeedbackErrors,
  type FeedbackInput,
  type FeedbackPost,
  type FeedbackSort,
  type FeedbackStatus,
} from '../feedback';
import { CHANGELOG } from './changelog';
import { currentLocale, translate } from './i18n';
import { breadcrumb, esc, layout, timeTag, type Viewer } from './pages';

/** The changelog and the feedback board (docs/DESIGN.md §9e). */

const SITE = 'https://promptshare.cc';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-12-18" → "18 Dec 2026" (the month is translated with the page). */
function day(date: string): string {
  const [y = '', m = '', d = ''] = date.split('-');
  return `${String(Number(d))} ${MONTHS[Number(m) - 1] ?? ''} ${y}`;
}

// ---- Changelog --------------------------------------------------------------------------------------

export function changelogPage(viewer: Viewer): string {
  const locale = currentLocale();
  const description =
    'What changed in Prompt Share, the MCP server for reusable AI prompts, skills and shared sessions: new features and improvements, newest first.';
  const entries = CHANGELOG.map(
    (
      entry,
    ) => `<section class="changelog-entry" id="${esc(entry.date)}" aria-labelledby="h-${esc(entry.date)}">
<p class="changelog-date"><time datetime="${esc(entry.date)}">${day(entry.date)}</time></p>
<h2 id="h-${esc(entry.date)}">${esc(entry.title)}</h2>
<ul class="plain">${entry.changes.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
</section>`,
  ).join('\n');
  return layout(
    'Changelog',
    `<div class="doc">
<p class="crumb"><a href="/">Prompt Share</a></p>
<h1>What’s new</h1>
<p class="lede">Every change you can notice, newest first. Ideas for what comes next are on the <a href="/feedback">feedback board</a>.</p>
<div class="changelog">
${entries}
</div>
</div>`,
    viewer,
    '/changelog',
    {
      path: '/changelog',
      description,
      data: [
        breadcrumb('/changelog', [['Changelog', '/changelog']]),
        {
          '@type': 'WebPage',
          '@id': `${SITE}/changelog#page`,
          url: `${SITE}/changelog${locale === 'en' ? '' : `?lang=${locale}`}`,
          name: translate('What’s new', locale),
          description: translate(description, locale),
          inLanguage: locale,
          dateModified: CHANGELOG[0]?.date,
          isPartOf: { '@id': `${SITE}/#website` },
        },
      ],
    },
  );
}

// ---- Feedback board ---------------------------------------------------------------------------------

const STATUS_NAME: Record<FeedbackStatus, string> = {
  open: 'Open',
  planned: 'Planned',
  started: 'Started',
  done: 'Done',
  declined: 'Declined',
};

const STATUS_TAG: Record<FeedbackStatus, string> = {
  open: 'tag',
  planned: 'tag tag-info',
  started: 'tag tag-wait',
  done: 'tag tag-good',
  declined: 'tag',
};

const statusTag = (status: FeedbackStatus) =>
  `<span class="${STATUS_TAG[status]}">${STATUS_NAME[status]}</span>`;

const author = (post: FeedbackPost) =>
  post.author ? `<span translate="no">@${esc(post.author)}</span>` : 'someone without a handle';

const votes = (n: number) => (n === 1 ? '1 vote' : `${String(n)} votes`);

/** Status, author, when, and the votes or whether it was answered: parts the page translates one by one. */
function meta(post: FeedbackPost, full: boolean): string {
  return [
    statusTag(post.status),
    post.hidden ? '<span class="tag tag-alert">Hidden</span>' : '',
    author(post),
    timeTag(new Date(post.createdAt * 1000).toISOString()),
    full ? votes(post.votes) : post.answer ? 'answered' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** The vote button, or the count alone for someone who can't vote on it. */
function voteBox(post: FeedbackPost, viewer: Viewer, returnTo: string): string {
  const count = `<strong>${String(post.votes)}</strong>`;
  const label = votes(post.votes);
  if (!viewer.signedIn) {
    return `<a class="vote" href="/signin?return=${encodeURIComponent(returnTo)}" aria-label="${label}" title="Sign in to vote">${count}</a>`;
  }
  if (post.hidden || (isClosed(post.status) && !post.votedByYou)) {
    return `<span class="vote vote-closed" role="img" aria-label="${label}">${count}</span>`;
  }
  return `<form class="vote-form" method="post" action="/feedback/${esc(post.id)}/vote">
<input type="hidden" name="return" value="${esc(returnTo)}">
<button class="vote${post.votedByYou ? ' vote-on' : ''}" type="submit" aria-pressed="${post.votedByYou ? 'true' : 'false'}" aria-label="${label}" title="${post.votedByYou ? 'Take back your vote' : 'Vote for this'}">${count}</button>
</form>`;
}

export interface BoardView {
  posts: FeedbackPost[];
  sort: FeedbackSort;
  status: FeedbackStatus | null;
  counts: Record<FeedbackStatus, number>;
  form: FeedbackInput;
  errors: FeedbackErrors;
  notice: string | null;
}

export function feedbackBoard(viewer: Viewer, view: BoardView): string {
  const query = (sort: FeedbackSort, status: FeedbackStatus | null) => {
    const params = new URLSearchParams();
    if (sort !== 'top') params.set('sort', sort);
    if (status) params.set('status', status);
    const q = params.toString();
    return `/feedback${q ? `?${q}` : ''}`;
  };
  const here = query(view.sort, view.status);
  const tab = (sort: FeedbackSort, label: string) =>
    `<a href="${esc(query(sort, view.status))}"${view.sort === sort ? ' aria-current="page"' : ''}>${label}</a>`;
  const chip = (status: FeedbackStatus | null, label: string, n?: number) =>
    `<a href="${esc(query(view.sort, status))}"${view.status === status ? ' aria-current="true"' : ''}>${label}${n === undefined ? '' : ` <span class="count">${String(n)}</span>`}</a>`;
  const rows = view.posts
    .map(
      (post) => `<li class="feedback-row">
${voteBox(post, viewer, here)}
<a class="feedback-link" href="/feedback/${esc(post.id)}"><span class="item-title" translate="no">${esc(post.title)}</span>
<span class="item-meta">${meta(post, false)}</span></a>
</li>`,
    )
    .join('');
  const errorFor = (field: keyof FeedbackInput) =>
    view.errors[field]
      ? `<p class="field-error" id="fb-${field}-error">${esc(view.errors[field])}</p>`
      : '';
  const invalid = (field: keyof FeedbackInput) =>
    view.errors[field] ? ` aria-invalid="true" aria-describedby="fb-${field}-error"` : '';
  const form = viewer.signedIn
    ? `<form class="form panel feedback-form" method="post" action="/feedback" novalidate>
<h2>Post an idea or problem</h2>
<label for="fb-title">Title</label>
<input id="fb-title" name="title" required maxlength="${String(FEEDBACK_LIMITS.title)}" value="${esc(view.form.title)}"${invalid('title')}>
${errorFor('title')}
<label for="fb-body">Details <span class="optional">optional</span></label>
<textarea id="fb-body" name="body" rows="4" maxlength="${String(FEEDBACK_LIMITS.body)}"${invalid('body')}>${esc(view.form.body)}</textarea>
${errorFor('body')}
<p class="hint">Everyone can read what you post, with your handle. Look for an existing post first and vote for it instead.</p>
<p><button class="button" type="submit">Post</button></p>
</form>`
    : `<p class="panel"><a class="button" href="/signin?return=/feedback">Sign in to post and vote</a></p>`;
  return layout(
    'Feedback',
    `<div class="title-row"><h1>Feedback</h1></div>
<p class="lede">Ideas and problems from people who use Prompt Share. Vote for what you want most; we answer here and say what is planned, started and done. What shipped is in the <a href="/changelog">changelog</a>.</p>
${view.notice ? `<p class="done-note" role="status">${esc(view.notice)}</p>` : ''}
${form}
<nav class="tabs" aria-label="Order">${tab('top', 'Most votes')}${tab('new', 'Newest')}</nav>
<p class="chips" aria-label="Status">${chip(null, 'All')}${FEEDBACK_STATUSES.map((s) => chip(s, STATUS_NAME[s], view.counts[s])).join('')}</p>
${view.posts.length ? `<ul class="list feedback-list">${rows}</ul>` : `<p class="empty">${view.status ? 'Nothing here with this status.' : 'Nothing posted yet. Be the first.'}</p>`}
<p class="muted">Something illegal or against the terms? <a href="/report">Report it</a>.</p>`,
    viewer,
    '/feedback',
  );
}

export function feedbackPostPage(
  viewer: Viewer,
  post: FeedbackPost,
  admin: boolean,
  error: string | null = null,
  notice: string | null = null,
): string {
  const self = `/feedback/${post.id}`;
  const adminForms = admin
    ? `<section class="panel admin-section" aria-labelledby="admin-title">
<h2 id="admin-title">Answer as an admin</h2>
<form class="form" method="post" action="/admin/feedback/${esc(post.id)}/answer">
<label for="status">Status</label>
<select id="status" name="status">${FEEDBACK_STATUSES.map((s) => `<option value="${s}"${s === post.status ? ' selected' : ''}>${STATUS_NAME[s]}</option>`).join('')}</select>
<label for="answer">Answer <span class="optional">shown under the post; empty removes it</span></label>
<textarea id="answer" name="answer" rows="4" maxlength="${String(FEEDBACK_LIMITS.answer)}">${esc(post.answer ?? '')}</textarea>
<p><button class="button" type="submit">Save</button></p>
</form>
<form method="post" action="/admin/feedback/${esc(post.id)}/hide">
<input type="hidden" name="hidden" value="${post.hidden ? 'no' : 'yes'}">
<button class="button button-quiet" type="submit">${post.hidden ? 'Show it again' : 'Hide it (spam or abuse)'}</button>
</form>
</section>`
    : '';
  const own = post.mine
    ? `<form method="post" action="${esc(self)}/delete"><button class="button button-quiet button-small" type="submit">Delete your post</button></form>`
    : '';
  return layout(
    post.title,
    `<p class="crumb"><a href="/feedback">Feedback</a></p>
${error ? `<p class="alert" role="alert">${esc(error)}</p>` : ''}
${notice ? `<p class="done-note" role="status">${esc(notice)}</p>` : ''}
<article class="feedback-post">
<div class="feedback-head">
${voteBox(post, viewer, self)}
<div>
<h1 translate="no">${esc(post.title)}</h1>
<p class="item-meta">${meta(post, true)}</p>
</div>
</div>
${post.hidden ? '<p class="alert">An admin hid this post. Only you and admins can see it.</p>' : ''}
${post.body ? `<div class="item-text feedback-body" translate="no">${esc(post.body).replace(/\n/g, '<br>')}</div>` : ''}
${
  post.answer
    ? `<section class="panel feedback-answer" aria-labelledby="answer-title">
<h2 id="answer-title">Answer from Prompt Share</h2>
<div class="item-text" translate="no">${esc(post.answer).replace(/\n/g, '<br>')}</div>
${post.answeredAt ? `<p class="muted">${timeTag(new Date(post.answeredAt * 1000).toISOString())}</p>` : ''}
</section>`
    : ''
}
${own}
</article>
${adminForms}
<p class="muted"><a href="/report?url=${encodeURIComponent(`${SITE}${self}`)}">Report this post</a></p>`,
    viewer,
    '/feedback',
  );
}
