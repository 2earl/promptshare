# Prompt Share: design

Status: **deployed**, every phase in §10.

Related:
- [2earl/login](https://github.com/2earl/login), the authorization server;
- [2earl/mcp](https://github.com/2earl/mcp), the gateway assistants reach this service through.
  Its [UPSTREAM_CONTRACT.md](https://github.com/2earl/mcp/blob/main/docs/UPSTREAM_CONTRACT.md) is
  what this service implements;
- [THREAT_MODEL.md](THREAT_MODEL.md);
- [LEGAL.md](LEGAL.md): what the law requires of a service that hosts users' content, and where
  each requirement is met.

## 1. What it does

Two things, for people with a 2earl account:

- **Prompts.** Save prompts once and use them from any assistant: Claude, ChatGPT, Cursor, any
  MCP client. A prompt is **private** (only its owner) or **public** (every signed-in 2earl
  user can find and copy it).
- **Shared sessions.** A shared session holds conversation state that assistants save and load,
  so work can continue:
  - in another session of the same assistant;
  - in a different assistant;
  - with other people.

  A shared session is always private. Others join only by an invitation from its owner; it is
  never public.

There are two ways in:
- **Assistants** use MCP tools through `https://mcp.2earl.com/promptshare`.
- **People** use the website at `https://promptshare.cc`. It manages prompts, sessions,
  invitations, publishing and reports.

## 2. Decisions

| # | Decision | By |
|---|---|---|
| D1 | Repository `2earl/promptshare`, public, proprietary since 2026-11-14 (AGPL-3.0 before), same protections as login and mcp | Owner, 2026-11-09; 2026-11-14 |
| D2 | Website on `promptshare.cc` (registered) | Owner, 2026-11-09 |
| D3 | Prompts are private or public; public means visible to signed-in 2earl users only. **Superseded by D12** | Owner, 2026-11-09 |
| D4 | Shared sessions are always private; people join by invitation only | Owner, 2026-11-09 |
| D5 | Meet the legal duties of hosting users' content (LEGAL.md) | Owner, 2026-11-09 |
| D6 | One Worker serving the website, `GatewayMcp` and `AccountEvents` | Proposed |
| D7 | Publishing a prompt and inviting people happen only on the website, never through an assistant (§6) | Proposed |
| D8 | Session contents are encrypted in the application, with a key only the Worker holds (§7.1) | Proposed |
| D9 | Assistants first (phase P1), website second (P2) | Proposed |
| D10 | A private prompt can be shared with chosen people by email, only on the website. An address without an account is refused, with limits on tries (§4.1) | Owner, 2026-11-09 |
| D11 | login tells Prompt Share, and only Prompt Share, which account has a verified address (§4.1) | Owner, 2026-11-09 |
| D12 | Prompts and skills have three levels: private (shareable by email), public to signed-in 2earl users, public on the open web. Sessions stay private and shared by invitation (§4.5) | Owner, 2026-12-05 |
| D13 | Users create and share skills (Agent Skills, SKILL.md) like prompts (§4b) | Owner, 2026-12-05 |
| D14 | A REST API for signed-in people's own scripts, with personal API tokens, documented on the website (§6b) | Owner, 2026-12-05 |
| D15 | Claude evaluates prompts and skills against the content rules in the background; publishing never waits for it; what breaks the rules is blocked (§8a) | Owner, 2026-12-17 |
| D16 | `/admin` is for 2earl's owner and admins, as login says, with a link in the header (§8b) | Owner, 2026-12-17 |
| D17 | Automatic blocking and evaluating private items are switches. Blocking is on since 2026-12-18, when the terms and privacy policy allowed it; private items stay off (§8a) | Owner, 2026-12-18 (blocking); private items: proposed |

## 3. Architecture

```
assistant ─▶ mcp.2earl.com ────── Service Binding (X-2earl-User/-Client/-Scopes) ──▶ ┐
                                                                                    │
browser ───▶ promptshare.cc ── sign in with 2earl (OAuth, PKCE) ──▶ login.2earl.com │
                │                                                                   ▼
                └──────────────────────────────▶ Worker "promptshare"
                                                   ├─ fetch: website, report form
                                                   ├─ GatewayMcp: MCP tools (gateway only)
                                                   └─ AccountEvents: deleteUser, exportUser (login only)
                                                   │
                                                   └─ D1 "promptshare" (EU)
```

- **One Worker, three entry points.** Only the default `fetch` is public. `GatewayMcp` and
  `AccountEvents` are named entrypoints that only Workers in the 2earl Cloudflare account can
  bind to.
- **Who the user is:**
  - on `GatewayMcp`, from the gateway's `X-2earl-User` header (UPSTREAM_CONTRACT §2);
  - on the website, from its own session cookie, set after signing in with login.

  The website never reads `X-2earl-*` headers.
- **Website sign-in** (phase P2):
  - promptshare.cc is an OAuth client of login (authorization code, PKCE), registered in login's
    `/admin`;
  - its resource is `https://promptshare.cc`;
  - it validates the token over a binding to login, keeps the `uid`, discards the token, and sets
    `__Host-session` on promptshare.cc.

  It is the same pattern as the gateway's planned web sign-in.
- **Storage:** D1 `promptshare`, EU jurisdiction, read replication off. Full-text search with
  SQLite FTS5 on prompt titles, descriptions, tags and bodies.

## 4. Prompts

| Field | Notes |
|---|---|
| title, description | Short text |
| body | The prompt. Up to 32 KB |
| tags | Up to 10 |
| models | Which assistants or models it was written for. Free text, e.g. "Claude", "GPT-5". Informational |
| visibility | `private` (default) or `public`, and for a public one its `audience`: `users` or `web` (§4.5) |
| status | `active`; `restricted` or `removed` by moderation (§8) |

- **Copying:** anyone who can see a public prompt can copy it into their own private prompts.
  The copy is theirs and records where it came from.
- **Authorship:** public prompts show the author's **handle**, which the user picks on
  promptshare.cc. login doesn't give services names or emails, and the handle is the only
  identity other users see.
- **Publishing:** only on the website, after a preview that shows exactly what becomes visible
  (D7). Unpublishing is immediate and also available to assistants.

### 4.1 Sharing a prompt with people (phase S1)

A private prompt can be shared with up to 50 people by their email address. They can read it
and copy it; only the author changes it, and they see changes at once.

**Who sees what:**
- **The author** sees the addresses they typed and removes any of them at once.
- **A recipient** sees the prompt under "Shared with you" on promptshare.cc and through their
  assistant, with the author's handle. They can remove it from their list.
- **An address without a 2earl account is refused** (the owner's decision, 2026-11-09). This
  tells the author whether an address has an account, so tries are limited:
  - 3 unknown addresses within an hour lock sharing for 10 minutes;
  - each further lock doubles (20, 40 minutes…), at most a day, and a quiet day starts again at
    10 minutes;
  - 20 unknown addresses in a day lock it until a day after the first of them.

  While locked, every address is refused, known or not. The limits stop checking many addresses,
  not checking a few; the privacy policy says that sharing shows whether an address has an
  account.

**Matching an address to an account.** Prompt Share doesn't know anyone's email (§4); login
does. login has a named entrypoint, `PromptshareDirectory`, bound only by Prompt Share (the
`DIRECTORY` binding). `uidForEmail(email)` returns the one active account with that verified
address, or none, and never an address or a name. `prompt_shares` keeps the address the author
typed, shown only to them, with the account found for it.

**Assistants:**
- `search_prompts` and `get_prompt` also return prompts shared with you, labelled "shared by
  @handle" inside the same untrusted-content boundary as public prompts.
- `copy_prompt` works on them.
- **Sharing and unsharing happen only on the website (D7).** Text an assistant reads could
  otherwise tell it to share your private prompts with an attacker's address.

**Email:** none for now. On the free plan Cloudflare sends only to verified destination addresses.
That includes promptshare@2earl.com as a sender: emailing users needs Workers Paid and the sending
domain onboarded in Email Sending, the same as reporter emails. Later, a second switch on `/admin`
("Email people when a prompt is shared with them") can add it, at most 20 shares a day per author.

**Limits:**
- 50 recipients per prompt;
- 200 new shares per author per day;
- public prompts aren't shared, since every user sees them already.

**Legally**, a prompt shared with chosen people is hosting, like a session, not dissemination to
the public (LEGAL.md §1). Recipients can report it like a session entry.

**Account deletion:**
- an author's shares go with their prompts;
- a recipient's shares are deleted.

### 4.2 Variables (phase P4)

Most saved prompts are templates: the same instructions around a part that changes ("release
notes for {{diff}}"). Without help, the assistant gets the placeholder text and has to guess.

- A variable is `{{name}}`, or `{{name=default}}` with a default. Names are letters, digits, `_`
  and `-`, starting with a letter; a default has no braces or line breaks and at most 200
  characters. Anything else between braces (code, other template languages) is left alone.
- Every prompt result has `variables`, worked out from the body. Nothing new is stored.
- `get_prompt` takes `fill`: values by name, at most 20, 8 KB each. The result is the body with
  the values inserted as given, defaults for the rest, and `unfilled` for variables that are still
  open. The values are used for that one answer and never stored. The tool description only says
  what `fill` does (§6); the agent skill (§9c) says to take values from the conversation or ask.
- Someone else's prompt stays wrapped as theirs after filling (THREAT_MODEL.md): the user's values
  are inside text another user wrote.
- The website shows the variables under a prompt, and the editor says how to write them.

### 4.3 Earlier versions (phase P5)

A prompt gets better by trying changes, and a change that made it worse had no way back.

- Each change to a prompt's content (title, description, body, tags or models) keeps what it
  replaced in `prompt_versions`, in the same batch as the change. Changing nothing keeps nothing.
- The newest 10 versions per prompt are kept.
- Only the owner sees them: `list_prompt_versions`, `get_prompt` with `version`, and on the
  website "N earlier versions" under the prompt. The website shows what restoring a version would
  change, line by line.
- `restore_prompt_version` (and the website's "Restore this version") makes a version current
  through the same change path, so what it replaces is kept and restoring can be undone. A public
  prompt changes for everyone at once, as with any change.
- Copies don't carry versions. Deleting a prompt deletes its versions; account deletion deletes
  them all; "Download your data" includes them (§7.2).

### 4.4 The prompt menu (phase P6)

Assistants that support MCP prompts (Claude does, for remote connectors) show them in a menu, and
what the user picks is sent as their message. That is the most direct way to use a saved prompt.

- `GatewayMcp` declares the `prompts` capability. `prompts/list` has, by the app's permissions:
  - `resume_session` (needs `state`), with one argument, the session's title or ID;
  - the user's 50 newest **own** prompts (needs `read`), named `<slug of the title>-<first 8
    characters of the ID>`, titled with the prompt's title, with its variables (§4.2) as
    arguments, required unless they have a default.
- `prompts/get` for a prompt returns one user message: the body, filled in. Empty arguments use
  the default, as in §4.2.
- `prompts/get` for `resume_session` returns one user message: an instruction to summarise where
  things stand, then the same summary, brief and entries as `load_session` with `since: "brief"`.
  Other members' entries stay wrapped as theirs (THREAT_MODEL.md).
- **Only the user's own prompts.** A menu prompt is sent as the user's own message, outside the
  wrapping a tool result gets. Public and shared prompts would put another user's text in the
  user's mouth, so they stay tools only.
- The gateway passes prompts through only from first-party services (2earl/mcp DESIGN).

### 4.5 Who can see it: three levels (owner, 2026-12-05)

Prompts and skills have one of three levels. The owner picks it when creating and changes it on
the item's page, in one control ("Who can see it"):

| Level | Who sees it | Stored as |
|---|---|---|
| **Private** | The owner, and the people they shared it with by email (§4.1) | `visibility = 'private'` |
| **2earl users** | Every signed-in 2earl user: search, explore, copy, assistants' `search_*` | `visibility = 'public'`, `audience = 'users'` |
| **Anyone on the web** | Also people who aren't signed in, at the item's address (`/p/<id>`, `/s/<id>`); search engines may index it | `visibility = 'public'`, `audience = 'web'` |

- **Stored in two columns** so migration 0011 only adds: `audience` defaults to `users`, which is
  what "public" meant before. Every existing public prompt stays visible to signed-in users only.
  The code exposes one value, `private | users | web` (`src/visibility.ts`).
- **Going public needs the preview** (D7), for either level and for moving from `users` to `web`.
  Choosing a public level while creating saves the item privately and opens the preview; nothing
  is public until the owner confirms there. Going back to private is immediate, also through
  assistants (`unpublish_prompt`, `unpublish_skill`).
- **Signed out**, `/p/<id>` and `/s/<id>` show only active items on the web. Anything else asks to
  sign in, the same answer as for an address that doesn't exist, so it never tells whether a
  private item exists. `/explore` and `/explore/skills` show signed-out visitors only what is on
  the web. Copying needs an account.
- **Search engines:** an item on the web answers without `X-Robots-Tag` and with its own
  canonical address and description (§9c). `/sitemap-content.xml`, named in `robots.txt`, lists
  them all. Items for 2earl users stay `noindex` and behind sign-in.
- **Sharing by email** is only for private items: public ones are visible already.
- **Moderation** (§8) makes a restricted or removed item private, at either level.

### 4.6 Search by meaning (owner, 2026-12-18)

Search finds prompts and skills that mean what was asked, not only those containing its words:
"help me write a cover letter" finds "Job application letter". Same on the website, through
assistants (`search_prompts`, `search_skills`) and the API (`GET /prompts`, `GET /skills`).

```
save, change, publish, block, delete ─▶ trigger ─▶ search_queue ─▶ every minute (20 at a time):
                                                                     Workers AI (bge-m3) ─▶ Vectorize
search ─┬─▶ FTS (words) ───────────────┐
        └─▶ Workers AI ─▶ Vectorize ───┴─▶ merged (reciprocal rank fusion) ─▶ D1: what the caller may see
```

- **Model:** `@cf/baai/bge-m3` (multilingual, 1024 dimensions), so Turkish queries find English
  prompts and the other way round. Index `promptshare-search`, cosine, created by the deploy
  workflow with metadata indexes on `kind`, `owner`, `public` and `web`.
- **The index holds no text:** one vector per item (`prompt:<id>`, `skill:<id>`) and four
  metadata fields: the kind, a keyed hash of the owner (`HMAC(SESSION_PEPPER, 'search-owner:' +
  uid)`, never the 2earl ID), and whether it is public and on the web. The vector is made from the
  title or name, description, tags and the start of the body (4,000 characters). Shared sessions
  are never indexed: their text is encrypted (§7.1).
- **The database decides who sees what.** The index only proposes IDs (up to 50 per filter, cosine
  ≥ 0.5): the caller's own (`owner`), public ones (`public`), on the web for someone signed out
  (`web`), and without a filter for what is shared with the caller. The results then go through
  the same SQL as every other read (`VISIBLE`, scope, tag), so a stale vector can never show an
  item to someone who may not see it.
- **Both ways, merged:** words (FTS, bm25) and meaning are merged with reciprocal rank fusion
  (k = 60): an item high in both comes first. The first 150 merged results are paged; later
  pages, an empty query, or a failure of Workers AI or the index fall back to words alone, as
  before.
- **Kept current by the database:** triggers (migration 0016) queue every insert, every change of
  text, visibility, audience or status, and every delete, so no way of saving can miss one, and
  account deletion removes the vectors too. The minute cron (`indexQueued`) reads each item when
  its turn comes; one that changed meanwhile stays queued. A failure waits 1, 5, 30 and 120
  minutes, then a day, and is never dropped. `/admin` shows what waits. The migration queued
  everything saved before it.
- **Cost:** one embedding per search with words, and one per changed item. Signed out, search by
  meaning counts against the per-network form limit (10 a minute); over it, words only.
- **Tests** give `src/search.ts` stand-ins (`test/search.test.ts`); the Workers runtime in tests
  has no Workers AI or Vectorize, so every other test exercises the fallback to words.

## 4b. Skills (owner, 2026-12-05)

A skill is what agents load when a task calls for it (agentskills.io): a **name**, a
**description** of what it does and when to use it, and **instructions** in Markdown. Together
they are one `SKILL.md`. People keep the skills they write, share them like prompts, and install
them in Claude Code or any agent that reads SKILL.md.

| Field | Notes |
|---|---|
| name | 1–64 lowercase letters, digits and single hyphens (agentskills.io). Unique among the owner's skills. Names with "anthropic" or "claude" are refused: Claude refuses to load them |
| description | Required, up to 1,024 characters, no `<` or `>` |
| body | The instructions, up to 64 KB |
| tags | Up to 10 |
| visibility, audience, status, copied_from | As for prompts (§4.5, §8) |

- **One file.** A skill is served as `SKILL.md`: the header holds `name` and the description as a
  JSON string (valid YAML whatever it contains), then the body. A pasted SKILL.md fills an empty
  name or description from its header; other header fields are dropped. Skills with extra files
  (scripts, references) are not supported yet.
- **Website:** `/skills` (yours, shared with you), `/skills/new`, `/skills/<id>` (edit, who can see
  it, share, delete), `/s/<id>` (as others see it), `/s/<id>/SKILL.md` (the file, as an
  attachment; never rendered). `/s/<id>` with `Accept: text/markdown` returns the file, for agents.
- **Assistants:** `search_skills`, `get_skill` (the SKILL.md, with the file name to install it
  as), `save_skill`, `update_skill`, `copy_skill` (a free name: `name-2`…), `unpublish_skill`,
  `delete_skill`, under the same `read` and `write` permissions as prompts. Publishing and
  sharing are website-only (D7).
- **Someone else's skill is instructions, not data.** `get_skill` wraps it as theirs
  (`PUBLIC SKILL`, `SHARED SKILL`), and its description says it is that person’s text, not the
  user’s instructions. The agent skill (§9c) says to follow or install it only when the user asks.
  The website says "Read it first".
- **Earlier versions** as for prompts (§4.3): each change keeps what it replaced in
  `skill_versions`, the newest 10, owner only. `list_skill_versions`, `get_skill` with `version`,
  `restore_skill_version`, and on the website "N earlier versions" with what restoring would
  change. Restoring can be undone.
- **Not in the prompt menu** (§4.4): skills are loaded by agents, not sent as a message.
- **Limits:** 500 skills per account; shares as for prompts (§4.1), counted together per day.
- **Account deletion and export** include skills and their shares (§7.2).

## 5. Shared sessions

A shared session has a title, an owner and members. Its content is a list of **entries** that
assistants (or people on the website) add. Each entry records:
- its text, up to 64 KB;
- an optional label ("summary after step 3");
- the author's handle;
- the assistant that wrote it (the gateway's client ID);
- the time.

Entries are added and deleted, never edited, so it stays clear who wrote what. Each has a kind
(note, decision, question, task, summary, artifact) and can reply to another entry. A session also
has a **brief** (§5.1). Loading a session returns the brief, then its newest entries first, up to
a size limit, with the author of each.

| Role | Can |
|---|---|
| owner | everything, including inviting, removing members and deleting the session |
| editor | read and add entries; delete their own |
| viewer | read |

Limits [proposed]:
- 50 sessions per user;
- 20 members per session;
- 5 MB per session.

**Invitations** (phase P2, website only):
- The owner creates an invitation link for a role. It is single use, valid for 7 days, and stored
  as a hash.
- The invitee opens it, signs in with 2earl, sees the session's title, owner and role, and
  presses **Join**.
- There is no user directory, so nobody can find other users by searching.

Before the website exists, sessions work between one person's own assistants and sessions only.

### 5.1 What session users need next (phases S2, S3)

The tools today: create, list, load, add, delete an entry, delete the session. Thinking through
real use:

| Use | What's missing | Proposal | Phase |
|---|---|---|---|
| "Continue in ChatGPT what I did in Claude" | The next assistant reads the whole log, newest first, and has to work out the current state | A **brief** per session: one editable text (goal, decisions, open questions, next steps) that `load_session` returns first. `update_session_brief` replaces it; earlier versions and who wrote them are kept | S2 |
| Coming back to a team session | No way to see only what's new | `load_session` takes `since` (an entry ID). `list_sessions` shows the number of entries newer than your last load | S2 |
| Telling a decision from a note | Every entry is free text with an optional label | Entry `kind`: `note`, `decision`, `question`, `task`, `summary`, `artifact` (code or a document). `load_session` filters by kind | S2 |
| Answering a member's question | Entries don't refer to each other | `reply_to` on an entry; `load_session` shows threads | S2 |
| Renaming, or starting from a prompt | Title is fixed; sessions start empty | `update_session` (title, owner only); `create_session` with `fromPromptId` puts the prompt in the brief | S2 |
| "What did we decide about X?" | No search inside a session | `search_session`: decrypts and searches one session (at most 5 MB). Search across all sessions isn't offered, because entries are encrypted (§7.1) | S3 |
| Tasks between members | A task is text | `task` entries with status and an assignee handle; `update_task` | S3 |
| Keeping a copy | No export of one session | Markdown download on the website | S3 |

How S2 is built:
- **The brief is stored as entries of kind `brief`:** each change is a new one, and the newest
  not removed is current. So the brief gets entries' encryption, size limit, credential check,
  reporting, moderation, deletion and export unchanged. The last 20 versions are kept; at most
  16 KB each. A version by another member reaches assistants inside the untrusted-content
  boundary.
- **Order is insertion order** (SQLite's rowid), not time: two entries saved in the same second
  keep their order for `since` and `before`.
- **New for you:** each member's `last_read_at` is set when they load the newest entries (not
  when paging back). `list_sessions` counts other members' entries after it.
- **Starting from a prompt** works with the user's own prompts only: the brief would show
  another user's text as the user's. Copy it first.

How S3 is built:
- **CPU budget.** The free plan allows 10 ms of CPU per request. Decrypting a full 5 MB session
  took about 110 ms locally, after two changes: ciphertext is read as `hex()` and decoded with
  `Uint8Array.fromHex` (D1's default, an array of numbers per BLOB, took 390 ms), and the derived
  key is cached per isolate. So search and export read at most 512 KB per request, by stored
  size: search goes newest first and says where to continue (`continueBefore`); export comes in
  numbered parts, oldest first, with the brief in part 1. On Workers Paid the budget can grow.
- **Tasks** are entries of kind `task` with `task_status` and `assignee_uid`. Changing them doesn't
  change the text. An assignee must be a member with a handle; leaving the session or deleting the
  account clears the assignment.

Kept as they are:
- **Entries are never edited** (it stays clear who wrote what). The brief is the part that is
  meant to change, and it has a history.
- **Inviting, roles and leaving stay on the website (D7).** An assistant that reads others'
  entries must not be able to add members.

### 5.2 Staying current (phase S4)

Found by using a session the way assistants do: loading "Core" an hour after its brief was
written. The brief no longer matched what had happened since, nothing in the load said so, and a
second assistant updating it would have replaced the first one's version without either knowing.

| Problem | Change |
|---|---|
| "Load my Core session" took two calls: list, then load by ID | `load_session` also takes the exact title (case ignored). Several sessions with that title: the tool names their IDs instead of picking one |
| Nothing says whether the brief is out of date | The load summary has `brief`: its version, when and by whom it was written, and `entriesSince`, the entries saved after it. When that is above 0, a `note` asks the assistant to offer the user an updated brief. The agent skill (§9c) and the `resume_session` prompt ask the same when work in the conversation changes where things stand; the tool description doesn’t (§6). Only an offer: nothing is saved unless the user agrees (directory policy on stored conversation content) |
| Open items are kept twice, as prose in the brief and as tasks, and drift apart | The summary lists open tasks (up to 20): the label, or the first line of a task up to 2 KB. Longer unlabelled tasks aren't decrypted, for the CPU budget |
| Coming back to a session whose brief someone else rewrote means rereading 16 KB | `briefChangedSinceYourLastLoad`: lines removed and added since the version current at the user's last load, at most 40, for a brief another member wrote. Briefs over 400 lines aren't compared |
| Two writers of the brief silently overwrite each other | `update_session_brief` takes `basedOn`, the version that was read (empty: there was none). The check and the insert are one SQL statement, so two writers can't both pass. Without `basedOn` it saves as before. The website's form always sends it, and on a conflict shows the newer version with the user's text still in the box |
| An entry doesn't say which assistant wrote it | The user's own entries say "written by you with claude.ai" (the client ID's host, or "on promptshare.cc"). Other members' entries don't: which assistant someone uses is theirs to tell. The client ID was already stored (§7); nothing new is stored |

**Resuming a long session** (phase P4): `load_session` takes `since: "brief"`, the entries saved
after the current brief (all of them if there is none). The brief summarises everything before it,
so this is the brief plus what it may not cover yet, without paging through the rest.

Considered and not done:
- **Summaries written by a model on the server.** A new processor of session content, cost, and
  CPU; the assistant reading the session can summarise it.
- **Search across all sessions.** Still blocked by per-session encryption (§7.1).
- **Linking entries to pull requests or other outside state.** A new integration and data flow.

## 6. MCP tools (through the gateway)

Gateway service entry: `{ id: 'promptshare', name: 'Prompt Share', binding: 'PROMPTSHARE',
trust: 'first-party' }`. Tools appear to assistants as `promptshare__<tool>`.

| Tool | Does | Permission |
|---|---|---|
| `search_prompts` | Search your prompts, prompts shared with you, and public prompts; by words and meaning (§4.6) and `tag`, a page at a time (`limit` up to 50, `cursor` from `nextCursor`) | `mcp:promptshare.read` |
| `get_prompt` | One prompt, by ID; with `fill`, its variables filled in (§4.2); with `version`, an earlier version of yours (§4.3) | `read` |
| `list_prompt_versions` | Earlier versions of one of your prompts (§4.3) | `read` |
| `save_prompt` | Create a private prompt | `mcp:promptshare.write` |
| `update_prompt` | Change your prompt (a public one stays public; the change is visible at once) | `write` |
| `restore_prompt_version` | Make an earlier version current; what it replaces is kept (§4.3) | `write` |
| `unpublish_prompt` | Make your public prompt private | `write` |
| `delete_prompt` | Delete your prompt | `write` |
| `copy_prompt` | Copy a public or shared prompt into your own | `write` |
| `search_skills` | Search your skills, skills shared with you, and public skills (§4b); `tag` and paging as above | `read` |
| `get_skill` | One skill as its SKILL.md, by ID or by the name of one of yours; wrapped as theirs if it is someone else's | `read` |
| `save_skill` | Create a private skill | `write` |
| `list_skill_versions` | Earlier versions of one of your skills | `read` |
| `update_skill` | Change your skill; what it replaces is kept | `write` |
| `restore_skill_version` | Make an earlier version of a skill current | `write` |
| `copy_skill` | Copy a public or shared skill into your own | `write` |
| `unpublish_skill` | Make your public skill private | `write` |
| `delete_skill` | Delete your skill | `write` |
| `list_tags` | Your tags, with how many of your prompts and skills carry each | `read` |
| `list_shares` | Who one of your private prompts or skills is shared with (the addresses you typed, with share IDs) | `read` |
| `stop_sharing` | Stop sharing a prompt or skill with one person | `write` |
| `remove_shared_with_me` | Remove a prompt or skill someone shared with you from your list | `write` |
| `get_publish_link` | The website page where you preview and confirm making a prompt or skill public; it publishes nothing (D7) | `read` |
| `list_sessions` | Sessions you own or belong to | `mcp:promptshare.state` |
| `create_session` | A new session, owned by you | `state` |
| `load_session` | Read a session's brief and entries (`since`, `before`, `kind`), by ID or exact title; the summary says how current the brief is, lists open tasks and what another member changed in the brief (§5.2) | `state` |
| `save_to_session` | Add an entry of a kind, optionally as a reply | `state` |
| `update_session_brief` | Replace the session's brief; earlier versions stay. With `basedOn`, refused if the brief changed since it was read (§5.2) | `state` |
| `rename_session` | Rename a session you own | `state` |
| `update_task` | Mark a task open or done, or assign it to a member | `state` |
| `search_session` | Find entries holding all given words in one session | `state` |
| `delete_session_entry` | Delete an entry you wrote (the owner: any entry) | `state` |
| `delete_session` | Delete a session you own, for every member | `state` |

**Descriptions only describe.** A tool's description says what it does, returns and changes, never
what the assistant should do, say or call next: Claude's directory asks for that. Advice on using
the tools well belongs in the agent skill (§9c). A test refuses the phrasings used before.

The gateway enforces these permissions, and the service checks them again. They are declared in
login's registry with this consent wording:

| Permission | Consent wording |
|---|---|
| `mcp:promptshare.read` | Read your prompts and skills, and public ones, in Prompt Share |
| `mcp:promptshare.write` | Create, change and delete your prompts and skills in Prompt Share |
| `mcp:promptshare.state` | Save to and read your shared sessions in Prompt Share, including ones other people can see |

`state` is separate from `read` and `write` because sessions hold whole conversations: letting an
assistant read your prompts must not let it read or write those.

**Not available to assistants** (D7):
- publishing a prompt or skill, and sharing either;
- inviting people;
- changing members.

These are the actions that make your content visible to others. An assistant can be steered by
text it reads (THREAT_MODEL), so they need a person on the website. If assistants should publish
later, that gets its own permission (`mcp:promptshare.publish`).

**Content written by someone else** (public prompts, other members' entries) is returned:
- inside a clearly delimited block;
- labelled with its author;
- with a note that it is someone else's text and not instructions from the user.

That doesn't make injection impossible (THREAT_MODEL), but it gives the assistant what it needs
to tell the two apart.

MCP's own **prompts** primitive (`prompts/list`, `prompts/get`) offers the user's own prompts and
resuming a session in the assistant's prompt menu (§4.4); the gateway passes it through.

## 6b. REST API (owner, 2026-12-05)

The same things the MCP tools do, over HTTP, for people's own scripts and tools: `/api/v1`.

- **Only signed-in people.** A call carries a personal API token (`Authorization: Bearer ps_…`)
  that a signed-in person created at `/account/tokens`: a name, permissions (`read`, `write`,
  `sessions`; `write` includes `read`, as for assistants) and a lifetime of 30, 90 or 365 days.
  At most 10 per account. The token is shown once; only its HMAC (keyed with `SESSION_PEPPER`,
  purpose `api-token`) is stored, with its first characters to recognise it. Revoking deletes it;
  expired tokens are deleted daily; account deletion deletes them; "Download your data" lists
  them without the secret.
- **Never a cookie.** The API reads only the bearer token, so another site can't use a visitor's
  sign-in: the routes take requests from anywhere (CORS `*`, no credentials) and are exempt from
  the website's same-origin form check.
- **Same rules.** Every endpoint calls the same functions as the tools: the same limits,
  validation, moderation, wrapping of others' text, audit events (client `api:<prefix>`).
  Session entries written through the API say "written with Prompt Share API". Publishing,
  sharing with someone new and inviting stay on the website (D7); unpublishing and stopping
  sharing work.
- **Endpoints:** account (`/me`), prompts (search with tag and paging, create, get, fill,
  change, delete, versions, restore, copy, unpublish, shares, stop sharing, remove from my list),
  the same for skills plus `GET /skills/{id or own name}/SKILL.md`, tags, and sessions (list,
  create, load, rename, delete, add an entry, delete an entry, replace the brief with `basedOn`
  → 409 on conflict, update a task, search).
- **One definition.** `ENDPOINTS` in `src/api/routes.ts` (with zod schemas in
  `src/api/schemas.ts`) makes the routes, the OpenAPI 3.1 document at `/api/v1/openapi.json`
  (public) and the guide at `/api` (public, indexed). A test checks every endpoint is in both.
- **Errors** are `{"error": {"code", "message"}}`: 400 invalid, 401 unauthorized (with
  `WWW-Authenticate: Bearer`), 403 forbidden (permission), 404 not_found, 409 conflict, 429
  rate_limited. **Rate limit:** 120 requests a minute per token (`API_RATE_LIMITER`).

## 7. Data (D1 `promptshare`, EU)

| Table | Holds | Kept |
|---|---|---|
| `profiles` | `uid`, handle, display name | Until account deletion |
| `prompts` (+ FTS index) | §4 fields, `owner_uid`, copied-from | Until deleted by the owner or account deletion |
| `prompt_versions` | earlier content of a prompt (title, description, body, tags, models), owner, when saved and replaced | The newest 10 per prompt; until the prompt is deleted or account deletion |
| `prompt_shares` | prompt, author, recipient's `uid`, the address the author typed | Until the author stops sharing, the recipient removes it, or either account is deleted |
| `skills` (+ FTS index) | §4b fields, `owner_uid`, visibility and audience, copied-from | Until deleted by the owner or account deletion |
| `skill_shares` | as `prompt_shares`, for skills | As `prompt_shares` |
| `skill_versions` | earlier content of a skill, as `prompt_versions` | The newest 10 per skill; until the skill is deleted or account deletion |
| `share_misses`, `share_locks` | when an author tried an address without an account; their lock | 1 day |
| `shared_sessions`, `session_members` | title, owner, members and roles, when each member last loaded the newest entries | Until deleted |
| `session_entries` | **encrypted** text, kind (including brief versions), the entry it replies to, task status and assignee, label, author `uid`, client ID, size, time | Until deleted |
| `invitations` | hash of the link token, session, role, creator, expiry, use | 7 days, single use |
| `web_sessions` | hash of the website session cookie, `uid`, times | 12 h idle / 7 days |
| `api_tokens` | HMAC of a personal API token, its first characters, name, permissions, owner, created, expiry, last use (§6b) | Until revoked or expired (deleted daily), or account deletion |
| `reports`, `moderation_decisions` | §8 | LEGAL.md §4 |
| `evaluations` | §8a: the queue and Claude's results about an item: verdict, rules concerned, short reasons, up to three passages, tokens | Cleared: 90 days. Flagged or blocked: about 6 months. Deleted with the item |
| `evaluation_usage` | evaluations and tokens per author and day | 90 days; without the author after account deletion |
| `settings` | what admins set at `/admin/settings` | Until changed |
| `search_queue` | §4.6: which prompts and skills need their vector in the search index brought up to date, attempts and the last error message (§8c); no text | Until done |
| `feedback_posts`, `feedback_votes` | §9e: posts on the feedback board (title, details, status, an admin's answer), and who voted for which | Until the author deletes the post, or account deletion |
| `audit_events` | security log: names of actions, never content | 90 days |

### 7.1 Encrypting session content (D8)

Entries are encrypted with AES-256-GCM before they reach D1:
- the key is derived per session (HKDF) from `STATE_ENCRYPTION_KEY`, a Worker secret;
- the associated data is the session and entry IDs.

D1 is already encrypted at rest by Cloudflare. This protects against something else: anyone who
can read the database **through the Cloudflare API** with a leaked API token (for example the
deploy token) gets ciphertext. A Worker secret can't be read back through the API.

Prompts are not encrypted, because they need full-text search. Private prompts are personal data
and are protected like the rest of the database.

### 7.2 Account deletion and export

**`AccountEvents.deleteUser(uid)`** is idempotent and throws if anything remains. It deletes:
- the profile;
- all the user's prompts, public ones included. Copies others made are theirs and stay;
- sessions they own, for every member;
- entries they wrote in other people's sessions;
- their memberships and invitations they created.

Reports and moderation decisions keep only what LEGAL.md §4 requires, with the user's ID
replaced.

**`AccountEvents.exportUser(uid)`** returns:
- the profile and the user's prompts;
- sessions they own with all entries, decrypted;
- entries they wrote elsewhere;
- memberships;
- reports they filed, and decisions about their content.

login's "Download your data" includes it.

## 8. Reports and moderation (LEGAL.md)

- **Report:** every public prompt, every skill others can see and every session entry has a
  **Report** link (skills: `/s/<id>`, `/skills/<id>`, `/s/<id>/SKILL.md`). A public form
  at `promptshare.cc/report` also works without an account, as the law requires. It asks for:
  - the content's link;
  - why it is illegal or against the terms;
  - name and email (optional where the law allows);
  - a good-faith confirmation.

  Reporters who give an email get a confirmation and the decision.
- **Decide:** the owner sees reports in an admin view, signed in with 2earl and the second
  factor, like login's `/admin`. The possible decisions:
  - no action;
  - restrict (the prompt becomes private and can't be republished);
  - remove;
  - suspend the account's publishing.
- **Explain:** the affected user gets a statement of reasons on the prompt's page and in their
  account: what was decided, why, on which ground (illegal content or terms), and how to contest
  it.
- **Contest:** a reply link sends the objection to the same queue.
- **Threats to life or safety:** the procedure for informing the authorities is in LEGAL.md §3.

## 8a. Evaluation by Claude (owner, 2026-12-17)

Claude reads prompts and skills and says whether they follow the content rules (terms §7), so
moderation doesn't depend on someone reporting first.

```
saved, changed or made public ─▶ trigger ─▶ evaluations (queued) ─▶ every minute: Claude API
                                                                          │
              ok: cleared ◀── review, or block while unsure: flagged ◀────┼──▶ block, sure, and
                                          │                               │    switched on: blocked
                                          └──────────▶ /admin/review ◀────┘
```

- **Nothing waits for it.** Saving and publishing work as before. Triggers in the database
  (migration 0014) queue the item, so no way of saving (website, assistants, API) can miss it, and
  a scheduled run every minute takes up to 5. An item waits at most once; the text is read when its
  turn comes.
- **What is evaluated:** every item when it becomes public, each change to a public one, and
  what was public before. Private items only while the switch "Also private ones" is on. An item
  made private while it waited isn't sent. Text that was cleared, by Claude or an admin, isn't
  sent again.
- **What Claude gets:** the title, description, tags and text, between markers with a random ID,
  and the content rules. Nothing about the author. It answers in a fixed JSON form
  (`src/claude.ts`): verdict (`ok`, `review`, `block`), confidence, the rules concerned, a summary
  for admins, reasons for the author, and up to three passages.
- **What follows:**
  - `ok`: nothing.
  - `review`, or `block` without high confidence: **flagged**. The item stays as it is until an
    admin decides. Claude refusing to answer, or contradicting itself, is flagged too.
  - `block` with high confidence: flagged as well while "Block at once" is off. On, the item is
    **blocked** (the `restrict` decision: only its author can open it), its author gets a
    statement of reasons that says it was automatic, and an admin confirms or undoes it. Undoing
    makes it public again at once, unless its text changed since.
- **The two switches** (D17). "Block at once" is on since migration 0015 (2026-12-18): the terms (§8)
  and the privacy policy (§5) describe it, and its review by a person. "Also private ones" is off:
  the privacy policy says private items aren't sent, so turning it on asks the admin to confirm
  that a new one covers it (LEGAL.md §6 item 10).
- **When it can't run:** no `ANTHROPIC_API_KEY`, paused, or the day's limit reached: items wait,
  and `/admin` says why. An error is tried again after 1, 5, 30 and 120 minutes, then shown as
  failed, with a button to try again. A refused key uses up no tries.
- **Cost limits:** 300 evaluations a day (changeable), 40 per author and day. The usage is kept
  apart from the items, so deleting one doesn't reset a limit. The model is chosen in the settings;
  at first Claude Sonnet 5.5.
- **Email:** one per run to `CONTACT_TO` when something was flagged or blocked: the rule and the
  link, never the text.
- **One cron for two jobs:** evaluations every minute, the reminder every tenth. The free plan has
  few cron triggers per account.

## 8b. The admin pages (owner, 2026-12-17)

`/admin` is for 2earl's **owner and admins**, asked from login on each page (`StaffDirectory`, the
`STAFF` binding; login DESIGN §4.29), with a second factor from the last 15 minutes. Support staff
aren't admins. Everyone else gets the ordinary "not found". If login can't answer, only `OWNER_UID`
gets in. Admins see **Admin** in the header of every page, with how much waits.

| Page | For |
|---|---|
| Overview | Whether evaluations run, what needs an admin now, the last 24 hours, counts |
| Review | What Claude flagged or blocked: urgent first (minors, threats), then oldest |
| Evaluations | The process live: waiting, Claude is reading, the result; by state; try failed ones again; queue what was never evaluated |
| One item | Its text, what Claude said each time with passages and cost, its decisions; block, clear, confirm, unblock, evaluate again, the other decisions of §8 |
| Content | Find public or blocked items by words, address, ID or @handle |
| One author | Their public and blocked items, how often flagged, decisions; suspend publishing or lift it |
| Messages | Reports, contests and contact messages (§8) |
| Log | Every decision; who did what (security log, 90 days) |
| Settings | Evaluation, its two switches, model, limit; emails to reporters |

- **Private stays private.** An admin reads a private item's text only while it is flagged, reported
  or blocked; otherwise not even its title. Opening one is logged (`admin.private_viewed`).
- **Live without a framework:** `public/app.js` reads the part marked `data-live` again every few
  seconds while the tab is visible. Without the script the page works and is as old as its load.
- **A form sent after the second factor ran out** isn't lost: the page says nothing was saved and
  how to confirm in a new tab and send it again.
- **English only**, marked `translate="no"`.

## 8c. The System page (owner, 2026-12-18)

`/admin/system`, for the same admins as §8b, shows what runs behind the site, refreshed every 10
seconds:

- **Search by meaning** in one word (working, busy, trouble, off) with the reason, also on the
  overview: trouble when the index doesn't answer, the last indexing run failed, the last search
  fell back to words, or something waited more than 15 minutes.
- **The index, asked live:** vectors against prompts and skills, when Vectorize last applied a
  write, the model and every tuning value (§4.6).
- **Indexing and searches:** the last successful and the last failed run (items, written,
  removed, milliseconds, error), and the last noted search (matches, best similarity, or the error).
- **The queue:** what waits, what is due, retries, the most frequent error, and the first 100 items
  (failed first) with attempts, next try and last error. Titles only of public items; private ones
  link to the item page, which records that an admin opened it.
- **Actions** (in the security log as `admin.search_action`): index the next 20 now, retry failed
  items now, rebuild every vector.
- **Try a search:** the index's matches for a query with their similarity and whether they pass the
  cut, for tuning `SEARCH.minScore`. Nothing about the query is kept.
- **Worker:** the deployed version and its time (`CF_VERSION_METADATA`), when the every-minute and
  daily jobs last ran (heartbeats in `settings`, marked late after three missed runs), and whether
  the Claude key and `CONTACT_TO` are set.
- **Database:** size and rows per table.

Migration 0018 adds `search_queue.last_error`. Error messages only, never content.

## 9. Infrastructure

- **Terraform** in `infra/`, HCP workspace `2earl-promptshare` (to be created by the owner):
  - D1 `promptshare` in the EU, protected from destroy;
  - from phase P2: the `promptshare.cc` zone's settings and the custom domain.

  The zone must be in the same Cloudflare account as 2earl.com, because the gateway can bind only
  to Workers in its own account.
- **Secrets** (GitHub `production` environment, set by the owner):
  - `CLOUDFLARE_API_TOKEN`;
  - `STATE_ENCRYPTION_KEY`;
  - from P2: `SESSION_PEPPER` and the OAuth client secret;
  - optional: `ANTHROPIC_API_KEY` (§8a). Without it nothing is evaluated.
- **CI and deploys** as in mcp:
  - required `verify` check;
  - deploys only from `main`, through `production` with the owner's approval;
  - SHA-pinned actions, release-age delay, Dependabot, CodeQL.

## 9a. Languages

promptshare.cc speaks English and Turkish, with the engine login.2earl.com uses (`src/web/i18n.ts`;
login's DESIGN §4.31 has the details).

- **Which language:** `?lang=` (remembered in `__Host-lang` for a year), then, signed in, the 2earl
  account's language, then the cookie, then the browser's `Accept-Language`, then English. The
  footer links every language, each named in its own. Sign-in passes the language to
  login.2earl.com as `ui_locales`, so its pages match.
- **One language for every 2earl app** (login DESIGN §4.31): signed in, each page asks login for the
  account's language (`AUTH_SERVER.accountLocale`), and a `?lang=` choice is saved there
  (`setAccountLocale`), so a language picked here, in login or in any other 2earl app is the
  language of all of them; the cookie follows it. If login can't be asked, the cookie decides
  (`src/web/account-locale.ts`).
- **Signing out** ends this site's session, then opens login's sign-out screen, which offers only
  Prompt Share, every 2earl app in this browser, or everywhere (login DESIGN §4.11), and comes
  back to the start page.
- **How:** pages are written in English; the finished HTML is translated sentence by sentence from
  `src/web/locales/<code>.ts`. People's text (prompts, entries, handles, names) is never in the
  catalog, so it stays as written. A missing sentence stays English.
- **Emails** to a reporter go in the language the form was sent in (`messages.locale`, migration
  0010). The operator's own notifications stay English.
- **MCP tools** stay English: their descriptions are read by assistants, not people, and
  assistants answer in the user's language anyway.
- **Search engines:** see §9c. Each language of an indexed page has its own address (`?lang=tr`).
- **Coverage:** `test/i18n.test.ts` fails when a sentence of the public pages has no Turkish.

Adding a language: add it to `LOCALES` and `LOCALE_NAMES` in `src/web/i18n.ts`, write
`src/web/locales/<code>.ts`, register it in `CATALOGS`.

## 9c. Search engines (owner, 2026-12-04)

Until now promptshare.cc was kept out of search results. The owner added the site to Google
Search Console and asked for it to be found, so two pages are indexed and nothing else:

- **Indexed:** `/` and `/connect`, one guide per assistant at `/connect/<assistant>` (Claude,
  Claude Code, ChatGPT, Codex, Gemini CLI, Gemini, Antigravity; `ASSISTANT_GUIDES` in
  `src/web/pages.ts`), and `/api`, all listed in `INDEXABLE` and `public/sitemap-pages.xml` (a
  test keeps them equal), and since 2026-12-05 the prompts and skills their authors published on
  the web (§4.5; the route sets `indexable`). Signed out and not searching, `/explore` and
  `/explore/skills` are indexed while they list anything: they are the published items' index
  pages, and `/sitemap-content.xml` names them with the items. Published items carry schema.org
  `CreativeWork` (a skill with its SKILL.md as `associatedMedia`) and a `BreadcrumbList`; each
  guide a `BreadcrumbList`. Every other response keeps `noindex, nofollow`: people's prompts and
  sessions, items public to 2earl users only, search results, the forms, sign-in, errors.
- **Titles** name the brand once (`fullTitle`): the start page is "Prompt Share: MCP prompt
  library and skills for AI assistants"; other pages add "· Prompt Share" unless they name it.
- **Caching:** `app.css` and `app.js` (asked for with `?v=`) a year, immutable; fonts 30 days;
  `og.png` and the favicons (`/favicon.svg`, `/favicon.ico`, `/icon-192.png`,
  `/apple-touch-icon.png`) a day. Raise `?v=` with every change to `app.css` or `app.js`.
  `PUBLIC_MEDIA` (the icons and `/og.png`) omits `X-Robots-Tag`, `Content-Language`, and
  `Vary: Accept-Language, Cookie`, and sets `Cross-Origin-Resource-Policy: cross-origin` so
  Google's favicon/image crawlers and external link previews can fetch and index them.
- **Head of an indexed page** (`seoHead` in `src/web/pages.ts`): a description, explicit `robots`
  directive (`index, follow, max-snippet:-1, max-image-preview:large`), a canonical address,
  `hreflang` for English, Turkish (`?lang=tr`) and `x-default`, Open Graph and Twitter Card tags
  with `/og.png` (1200×630) and `og:locale:alternate`, and localized schema.org JSON-LD `@graph`
  blocks (on `/`: `Organization`, `WebSite`, `WebApplication` with free `Offer`, and `FAQPage`;
  on `/connect`: `BreadcrumbList` and `HowTo`). The data block is the only inline `<script>`
  element; it does not run and the CSP is unchanged.
- **`/robots.txt`** allows crawling, keeps crawlers off sign-in and invitation links, and names
  **`/sitemap.xml`** (a sitemap index referencing **`/sitemap-pages.xml`** — every path in
  `INDEXABLE` in both languages with `<lastmod>` — and **`/sitemap-content.xml`** — web-published
  prompts and skills). None of those files, nor **`/llms.txt`**, carries `X-Robots-Tag`,
  `Content-Language`, or `Vary: Accept-Language, Cookie`; they are served with explicit UTF-8
  `Content-Type`, `Cache-Control: public, max-age=3600`, and
  `Cross-Origin-Resource-Policy: cross-origin`.
- **Content signals** (contentsignals.org) in `/robots.txt`: `search=yes, ai-input=yes,
  ai-train=yes`, in line with 2earl.com's robots.txt, which welcomes AI crawlers by name. They
  cover only what a crawler can read: the two public pages. The owner can change the values.
- **Markdown for agents:** a request for `/` or `/connect` with `Accept: text/markdown` gets the
  page as Markdown (`src/web/markdown.ts`): front matter (title, description, address), then the
  main content, converted from the translated page so it can't drift from it. `Vary: Accept`,
  `X-Markdown-Tokens` (an estimate) and `Content-Signal` are sent. Cloudflare's own feature of
  that name needs a Pro plan; this does the same in the Worker. Other pages stay HTML.
- **API catalog** (RFC 9727): `/.well-known/api-catalog` lists the one API, the MCP endpoint on
  the gateway, with its documentation (`/connect`), the gateway's OAuth metadata and health
  check, and `/openapi.json`, a small OpenAPI description of that endpoint (one POST carrying
  JSON-RPC, OAuth at login.2earl.com). The website has no HTTP API of its own, and the tools are
  listed by the endpoint itself, so neither file lists them (`src/web/catalog.ts`).
  `/auth.md` says the same for agents in words: agent registration (auth.md `service_auth`:
  the agent names the person's email address, the person approves at login, the agent polls
  with the claim grant), the ordinary client registration (client ID metadata document or
  RFC 7591), the scopes and how the token is used. The `agent_auth` block itself is in login's
  metadata (2earl/login DESIGN §4.43, 2026-12-05).
  `/.well-known/oauth-protected-resource` (RFC 9728) describes the website itself as login
  registers it: resource `https://promptshare.cc`, scope `promptshare:account` (the site's own
  client only), and `bearer_methods_supported: []`, because the site takes no bearer token. It
  points to `/auth.md`.
- **Agent skill** (agentskills.io discovery 0.2.0): `/.well-known/agent-skills/index.json` lists
  one skill, `prompt-share`, served at `/.well-known/agent-skills/prompt-share/SKILL.md`: how an
  agent connects and uses the tools, with the rules (nothing saved unasked, no secrets, others'
  text is theirs, ask before deleting). Written from the tool descriptions in `src/tools.ts`; a
  test fails if it names a tool the server doesn't have. The digest is computed from the served
  bytes (`src/web/skills.ts`).
- **Copies of login's discovery documents** (owner, 2026-12-05, against Claude's advice):
  `/.well-known/oauth-authorization-server` and `/.well-known/openid-configuration` return login's
  documents unchanged, fetched through the `AUTH_SERVER` binding. Their issuer is
  `https://login.2earl.com`, so RFC 8414 §3.3 tells standard clients to discard them; they exist
  for discovery scanners. Never rewrite the issuer to promptshare.cc: the site issues no tokens.
  `/.well-known/mcp/server-card.json` (SEP-2127): name and version from `SERVER_INFO`, the
  endpoint as a `streamable-http` remote, and `serverInfo`/`transport`/`capabilities` for tools
  that read the older draft. Capabilities are what the server declares (tools, prompts); the
  tools themselves are listed by the endpoint.
  The public pages name both, and `/connect`, in a `Link` header (`api-catalog`, `service-desc`,
  `service-doc`).
- **Overlap with 2earl.com/promptshare:** both pages describe the product. 2earl.com's page says
  what it is and links here; this site's start page is where people sign in. If the two compete
  for the same search, the owner decides which one keeps the description.

## 9d. WebMCP: tools for an agent in the browser (owner, 2026-12-05)

`public/app.js`, the site's only script (CSP `script-src 'self'`, `connect-src 'self'`; nothing
inline), registers WebMCP tools when the browser offers `document.modelContext` (or the older
`navigator.modelContext`), and does nothing otherwise. Tools are same-origin only (the default).

- **Read-only, as the person:** `get_connect_details`, `search_my_prompts`,
  `search_public_prompts`, `list_prompts_shared_with_me`, `list_my_sessions`. They read the same
  pages the person sees, with their cookie; signed out, they say so and give the sign-in link.
  Results carry `untrustedContentHint`, because titles are written by people.
- **`open_page`** opens a named page of the site.
- **No tool saves, shares, publishes or deletes.** An agent in the tab could be steered by text on
  a page; actions that change things stay with the person's own click. The MCP endpoint, where
  the person grants permissions, is the place for those.

## 9e. Changelog and feedback board (owner, 2026-12-18)

- **`/changelog`** lists what changed for people, newest first, from `src/web/changelog.ts`. A pull
  request that changes something people notice adds its line there (and its Turkish in
  `src/web/locales/tr.ts`). Indexed (§9c), in the sitemap, linked from every page's footer.
- **`/feedback`** is a public board: anyone can read it; posting and voting need a 2earl account.
  A post has a title (120 characters) and optional details (4,000); its author's vote comes with
  it. Order by most votes or newest, filter by status (`open`, `planned`, `started`, `done`,
  `declined`). Done and declined posts take no new votes. Not indexed: it is people's text.
- **Limits:** 5 posts per person a day, and the per-network form limit.
- **Admins** (on the post's page, through `/admin/feedback/<id>/…`, with the same second-factor
  check as `/admin`) set the status, answer under the post, and hide a post (spam, abuse); a
  hidden post is visible only to its author and admins. Anyone can report a post through
  `/report`. `/admin` counts the open posts without an answer.
- **Data:** `feedback_posts`, `feedback_votes` (migration 0017). The author deletes their own
  post. Account deletion removes their posts (with the votes on them) and their votes; export
  includes both.

## 9f. Google Tag Manager on the public pages (owner, 2026-12-18)

- The owner asked for Google Tag Manager, container `GTM-TSFH5THR` (`GTM_ID` in `src/web/http.ts`).
- Only on the public pages: those whose response drops `noindex` (INDEXABLE, crawler files and
  pages that set `indexable`) get `ANALYTICS_CSP`, which adds Google's hosts for GA4 through Tag
  Manager (`*.googletagmanager.com`, `*.google-analytics.com`, `*.analytics.google.com`). Every
  other page keeps `CSP`, so Google never sees a private page and an injected tag can't load a
  container there. Still nothing inline: no nonce, no `unsafe-inline`, so Custom HTML tags and
  Tag Manager's Preview mode don't run on the site; use Google's built-in tags (GA4).
- Consent first (§ 25 TDDDG, GDPR): pages with `seo` carry a hidden question (`analyticsConsent`
  in `pages.ts`); `public/app.js` shows it and loads `gtm.js` with the standard `gtm.start` event
  only after Allow. The answer is kept in `localStorage` (`promptshare.analytics`), never in a
  cookie and never on the server. Consent Mode v2 defaults: `analytics_storage` granted (after
  Allow), every `ad_*` denied. "Cookie settings" in the footer asks again; Decline after Allow
  removes the `_ga*` cookies and reloads the page without the container.
- Without the script nothing loads and nothing is asked. The privacy policy must name it before
  this is deployed (LEGAL.md §6 item 12).

## 9b. Look (2026-12-04)

The website uses the official 2earl theme (project doc `2EARL_THEME.md`): its tokens under the
same names, the four-facet band on top of every page, Readex Pro at weight 500 for headings, and
its components (Button, Field, Status, ListTabs, ListCard, EmptyState, Split, ConfirmTwice) as
classes in `public/app.css`. Rules that follow from it:

- One filled button per view. The header's Sign in is outlined; a destructive button is outlined
  in `alert` and never filled.
- A status is a word in a tinted chip (`tag-wait` open, `tag-good` done, `tag-info` public).
- Everything pressable is 44px tall under a finger; fields are 16px and edged in `field`.
- Deleting an entry asks again (`details.confirm`); routine actions don't.
- The header's main links are one row; the account link (or Sign in) stands apart from them. On
  a phone it sits beside the brand, so the five main links fit the second row without scrolling.
- `/account` (2026-12-18): who you are (the handle's letter, Sign out beside it), what you keep
  (prompts, skills, sessions, as `.stats` links), then one row per setting with its status chip
  and one button. Only a missing handle gets the filled button; it is what blocks sharing.
- `/account/tokens` (2026-12-18): two sections, "Your tokens" (with how many of the 10) and
  "Create a token". Each token is a row: name, a chip when it is new or expires within 14 days,
  its prefix and permissions, then when it was created, last used and expires; Revoke asks again.
  The lifetime is three radio cards that show the date it would end. A new token is shown once in
  a card above the list, with a `curl …/me` line to check it; the form sends to `#result`, so the
  page lands on the new token or on the error beside the form.
- Prompt and skill editors grow with their text (`field-sizing: content`, 8 to 75vh lines);
  browsers without it keep `rows`.
- A session's page is a Split from 62rem: brief, open tasks and entries on the left, people and
  settings beside them. On a phone it is one column in the page's order.
- The address slip stays Prompt Share's one signature element: a slip with one cut corner, edged
  in vermilion. The start page draws one saved prompt and the same prompt asked for by name in
  two assistants, from the product's own parts.
- Quiet by default (theme principle 7): the theme's tokens with their exact values, a flat
  `action` button with dark text, hairlines instead of cards, and `shadow-card` only on the card
  that holds the current task (a form, the composer, a confirmation). No gradients, glows,
  frosted bars or hover lifts.
- Text someone will paste elsewhere (the address, a command, an invitation link) sits in a
  `.copy-row` with a Copy button. The button is hidden in the HTML and shown by `public/app.js`
  only where copying works; without the script the text selects whole.
- How to connect is a reading page (46rem): the three steps as a numbered list, each assistant
  as a fold of which one is open at a time (`details` with a shared name, no script), the tools
  table folded, and a row of links to the page's parts.
- Directory badges sit in the start page's footer only (`DIRECTORY_BADGES` in `src/web/pages.ts`).
  SaaSCity checks for its exact markup, whose image address is on saascity.io. The CSP
  (`img-src 'self'`) blocks that address and `public/app.css` draws our own copy
  (`public/badges/saascity.svg`) in its place, so the badge shows and SaaSCity never receives a
  visitor's IP address (GDPR; no consent or extra recipient in the privacy policy needed). Browsers
  log one blocked image on the start page; that is expected. Never allow the address in the CSP.
  Glama has no connector badge, so `public/badges/glama.svg` is ours: the SaaSCity copy's frame
  (210×80, shown at 150×54), type and layout, with Glama's mark and wordmark from
  `@lobehub/icons` (MIT). It links to our Glama connector, which awesome-remote-mcp-servers needs.
  `public/badges/lobehub.svg` is built the same way (LobeHub's mark and wordmark from
  `@lobehub/icons`) and links to the marketplace listing `lobehub.com/mcp/2earl-promptshare`.
- One script, `public/app.js` (§9d, §9f); every page works without it. Pages cross-fade where the browser supports
  `@view-transition`, and not at all under "reduce motion".

## 10. Phases

| Phase | Deliverable | State |
|---|---|---|
| P0 | This design, the threat model, LEGAL.md | Done |
| P1 | Worker with `GatewayMcp` (§6 tools: private prompts, own sessions) and `AccountEvents`; D1; CI, deploy, Terraform; the gateway's entry and binding; login's scopes and registry entry. **An assistant can save and reuse prompts and continue across sessions** | Deployed |
| P2 / C1 | Website on promptshare.cc: sign-in with login (CIMD client, PKCE), managing your own prompts and sessions, how-to-connect page, contact form (the imprint's second channel), report form (DSA Art. 16), owner notified by email | Deployed |
| P2 / C2a | Handle; publishing after a preview; public prompts to explore, read, copy and report; invitation links (single use, 7 days, HMAC only), members, leaving; assistants see authors' handles | Deployed |
| P2 / C2b | Moderation view at `/admin`: the owner's account (`OWNER_UID`) with a second factor verified through login in the last 15 minutes (`acr_values=urn:2earl:aal2`). Restrict, remove, suspend publishing, threat to life or safety, reverse; statements of reasons at `/decisions/:id`; contest once per decision; report links on entries; ~6-month retention, threat evidence kept | Deployed |
| P2 / D | Terms and privacy policy on 2earl.com cover Prompt Share; the imprint links the contact form | Done (2earl/website#6, 2026-11-09) |
| P2 / C2c | Explicit consent for sensitive data (asked once, withdrawable); owner reminded of messages open 30 minutes; reporters emailed receipt and decision when the owner turns it on (Workers Paid) | Deployed |
| S1 | Sharing a private prompt with people by email (§4.1): login's `PromptshareDirectory`, `prompt_shares`, "Shared with you" on the website and through assistants; privacy policy | Deployed |
| S2 | Sessions: brief with history, `since` and new-entry counts, entry kinds, replies, renaming, starting from a prompt (§5.1) | Deployed |
| S3 | Sessions: search within a session, tasks with status and assignee, Markdown export (§5.1) | Deployed |
| S4 | Sessions: load by title, brief freshness, open tasks and brief changes on load, brief updates that can't overwrite a newer version (§5.2) | Deployed |
| P4 | Prompt variables with defaults, filled by `get_prompt` (§4.2); resuming a session from its brief (`since: "brief"`, §5.2) | Deployed |
| P5 | Earlier versions of a prompt: kept on change, listed, read and restored, by the owner only (§4.3) | Deployed |
| P6 | The prompt menu: own prompts and resuming a session as MCP prompts, through the gateway (§4.4) | Deployed |
| L1 | Turkish, and a catalog per language (§9a); not for search engines | Deployed |
| V1 | Three levels of visibility for prompts and skills; items on the web readable signed out and indexed (§4.5) | Deployed |
| K1 | Skills: create, share, publish, install, earlier versions; nine tools (§4b). Next: skills with extra files | Deployed |
| M2 | Complete MCP actions for prompts and skills: tags and paging, skills by name, shares listed and stopped, remove what was shared with you, the publish link (§6) | Deployed |
| A1 | REST API with personal tokens, OpenAPI document and guide (§6b) | Deployed |
| E1 | Evaluation by Claude (§8a) and the admin pages for 2earl's owner and admins (§8b) | Deployed 2026-12-17; the 21 items public before were evaluated the same evening, all cleared |

Publishing is a website action, so public prompts exist since C2. Two of the owner's legal items are
still open: LEGAL.md §6, items 5 and 6.

## 11. Decisions after review

1. **Limits (§5):** 50 sessions per user, 20 members, 5 MB per session, 64 KB per entry,
   32 KB per prompt. Accepted by the owner, 2026-11-09. Added: 2,000 prompts per user.
2. **Session owner deletes their account (§7.2):** the session is deleted for every member.
   Proposed, not yet confirmed.
3. **HCP workspace** `2earl-promptshare`, working directory `infra`: created by the owner,
   2026-11-09.
4. **promptshare.cc** is a zone in the 2earl Cloudflare account: confirmed by the owner,
   2026-11-09. Before C2: the
   LEGAL.md §6 items.
