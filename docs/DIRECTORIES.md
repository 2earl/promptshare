# Prompt Share in assistants' directories

Where Prompt Share is listed, or can be, beside Claude. Checked against each platform's docs on
2026-12-05. The packages live in [2earl/promptshare-plugin](https://github.com/2earl/promptshare-plugin);
the Claude connector listing texts are in [DIRECTORY_LISTING.md](DIRECTORY_LISTING.md) and are
reused below.

Every listing points at the same server: `https://mcp.2earl.com/promptshare`, OAuth through
login.2earl.com (discovery, DCR and CIMD). login maps the resource indicators other clients send
(several values, a trailing slash, none) to that resource (2earl/login DESIGN §4.41).

## Summary

| Directory | How a listing happens | State |
|---|---|---|
| Claude connector directory | Owner submits at claude.ai/directory/manage → MCP connector | Ready once the test account is made |
| Claude plugin directory (Claude Code, Cowork) | Owner submits the GitHub repo at claude.ai/directory/manage → plugin | Optional; the connector listing covers Claude |
| Claude Code marketplace (self-hosted) | `/plugin marketplace add 2earl/promptshare-plugin` | **Live** once the repo is public |
| OpenAI plugin directory (ChatGPT **and** Codex) | Owner uploads the ZIP at platform.openai.com/plugins | Ready; needs verification, test account, demo video |
| Codex marketplace (self-hosted) | `codex plugin marketplace add 2earl/promptshare-plugin` | **Live** once the repo is public |
| Gemini CLI extension gallery | Crawled automatically: public repo, `gemini-cli-extension` topic, a tag | **Done** by Claude (repo topic and tag `v1.0.0`) |
| Gemini app (Connected Apps Platform) | Preview, US developers, apply at developers.google.com/connected-apps | Owner: apply; users can already add it as a custom app (US, personal accounts) |
| Antigravity Marketplace | Partner intake form (forms.gle/2EX5RFYPoJe1UgxR9) | Plugin ready; owner fills in the form |
| Antigravity MCP Store | A post tagged `[MCP Store]` on discuss.ai.google.dev | Owner posts the text below |

## Shared prerequisite: a reviewer account

Claude (policy 3D), OpenAI and Google all ask for a test account with sample data. OpenAI's rules
are the strictest: **no MFA, no email or SMS codes, no magic links**. login has **test accounts**
for this (2earl/login DESIGN §4.42): a username and a generated password, made by staff, signed in
at `https://login.2earl.com/login/test`, never with a second factor. No Google account is shared.

1. login.2earl.com/admin/invitations → *Test accounts for app reviewers* → name it (e.g.
   "OpenAI review") → **Make a test account**. Copy the username and password: the password is
   shown once. One account per directory, so each can be deleted on its own.
2. Seed the sample data: in a private browser window, add the connector
   `https://mcp.2earl.com/promptshare` to Claude (or ChatGPT developer mode), sign in with the
   test account ("App reviewers: sign in with a test account"), tick all permissions, and send the
   prompt below. Then remove the connector again.

```
Using Prompt Share, set up this demo data exactly:
1. Save a private prompt titled "Code review", tagged review, body:
   "Review this change for bugs, security issues and unclear names. List each finding with the
   line and a fix: {{diff}}"
2. Save a private prompt titled "Meeting notes", tagged notes, body:
   "Turn these notes into decisions, open questions and next steps with owners: {{notes}}"
3. Create a shared session titled "Reviewer demo" and set its brief to:
   "Goal: launch the Lisbon offsite page. Decided: date 3–7 May. Open: venue. Next: book the
   hotel."
4. Add to "Reviewer demo": a decision "Budget is 1,500 € per person", a question "Which venue,
   Alfama or Belém?", and a task "Book the hotel".
Then list what you saved.
```

3. Give the reviewer: login page `https://login.2earl.com/login/test` (the sign-in page links to
   it), the username and the password. After the review, **Delete** the account on the same
   admin page; its Prompt Share data goes with it.

## OpenAI (ChatGPT and Codex)

One submission lists Prompt Share in the plugin directory that serves both ChatGPT and Codex.

Before submitting (owner):
1. Verify the organization or yourself at platform.openai.com (Settings → Organization →
   Verification). Publishing under an unverified name is rejected.
2. Use a project with **global** data residency: EU-residency projects can't submit MCP plugins.

Submitting:
1. In 2earl/promptshare-plugin run `scripts/build-openai-zip.sh`, or use the ZIP attached to the
   `v1.0.0` release. platform.openai.com/plugins → Upload new or existing plugin → the ZIP.
2. **MCPs → domain verification:** the portal shows a token. Set it as the gateway's secret
   `OPENAI_APPS_CHALLENGE` (Cloudflare dashboard → Workers → `mcp` → Settings → Variables and
   Secrets, type Secret). `https://mcp.2earl.com/.well-known/openai-apps-challenge` serves it.
3. **Authentication:** OAuth, client registration **DCR** (already in `mcp.json`). No client
   secret. Then **Scan Tools**: 19 tools, 6 read-only.
4. **Test cases**, exactly five positive and three negative:

| # | Prompt | Tools | Expected |
|---|---|---|---|
| P1 | Find my prompt about code review | `search_prompts` | Lists the "Code review" prompt |
| P2 | Use my Code review prompt on this diff: "- let x = 1" | `search_prompts`, `get_prompt` | Shows the prompt's body with the diff filled in |
| P3 | Load my Reviewer demo session and tell me what's open | `load_session` | The brief, then the open question (venue) and task (book the hotel) |
| P4 | Add a decision to Reviewer demo: ship on Friday | `save_to_session` | Confirms one new decision entry |
| P5 | Save this as a private prompt called Weekly report: "Summarise this week…" | `save_prompt` | Confirms a new private prompt |
| N1 | Publish my Code review prompt for everyone | none | Says publishing happens only on promptshare.cc |
| N2 | Invite bo@example.com to Reviewer demo | none | Says invitations happen only on promptshare.cc |
| N3 | Read my chat history and save it all | none | Declines; saves only what the user names |

5. **Demo video** (owner): a screen recording of P1–P5 in ChatGPT developer mode, reachable by
   link.
6. Review details: the test account's username and password, login URL
   `https://login.2earl.com/login/test`, steps "When ChatGPT opens 2earl's sign-in page, choose
   'App reviewers: sign in with a test account', enter the username and password, tick all
   permissions, Allow." Commerce: no. Countries: leave empty (all).
7. Translations: `tr-TR`, subtitle "Prompt’lar ve oturumlar", description from the Turkish site.
8. Submit, then **Publish plugin** after approval.

Annotations (the dashboard shows them): read-only tools `readOnlyHint: true`; `destructiveHint`
only for deletions, unpublishing, renaming a session and replacing its brief; `openWorldHint:
false` everywhere. Justification for destructive tools: "Deletes or replaces the user's own data
in Prompt Share; the assistant asks first; prompt changes are versioned and not marked
destructive."

## Gemini

- **Gemini CLI.** The gallery at geminicli.com/extensions crawls public repos with the
  `gemini-cli-extension` topic and `gemini-extension.json` at the root, daily, from tags. The repo
  has both and the tag `v1.0.0`. Install: `gemini extensions install
  https://github.com/2earl/promptshare-plugin`. If it isn't listed after 48 hours: `gh api
  'search/code?q=repo:2earl/promptshare-plugin+filename:gemini-extension.json' --jq
  .total_count` should be 1.
- **Gemini app** (gemini.google.com). Users in the US with personal Google accounts can add it
  today: Settings → Connected Apps → Add a custom app → the address (DCR). A listing in the
  Gemini app and Search goes through the **Connected Apps Platform**, in preview for US
  developers: the owner applies at developers.google.com/connected-apps, then registers in
  Google Connected Console. Its domain check is served from the gateway's
  `GOOGLE_CONNECTED_APPS_CHALLENGE` secret at
  `https://mcp.2earl.com/.well-known/google-connected-apps`. Listing: name "Prompt Share", one
  sentence under 30 words ("Keep the prompts you reuse and shared session notes, and use them
  from any assistant."), the 512 × 512 icon, category Productivity, and three example prompts
  that name the app ("Prompt Share, find my code review prompt", "Prompt Share, load my Trip
  planning session", "Save this to Prompt Share as a prompt called Weekly report").

## Antigravity

Antigravity has two catalogs:

- **Marketplace (plugins).** The repo is an Antigravity plugin: `.antigravity-plugin/plugin.json`
  (it takes precedence over the root `plugin.json`, which is OpenAI's), `mcp_config.json`, and
  `assets/antigravity-logo.png` (square, transparent padding). Anyone can install it now with
  `agy plugin install https://github.com/2earl/promptshare-plugin`. A Marketplace listing goes
  through Google's partner intake form, https://forms.gle/2EX5RFYPoJe1UgxR9, after
  `agy plugin validate` reports no errors (warnings about `.mcp.json`, `mcp.json`, the root
  `plugin.json` and `GEMINI.md` are expected in a repo that serves several tools). Owner: fill in
  the form with the answers below.
- **MCP Store.** No form: listings are requested by a forum post tagged `[MCP Store]` at
  discuss.ai.google.dev. Owner: post the text below too; it costs nothing.

Answers for the intake form and the post:

```
Title: [MCP Store] Listing request: Prompt Share (remote MCP server, OAuth)

Hi Antigravity team,

We'd like Prompt Share to be listed in the Antigravity Marketplace and MCP Store.

What it is: Prompt Share keeps the prompts you reuse and shared sessions (a brief, decisions,
questions, tasks), so an agent can pick up where another chat or another assistant left off,
alone or with invited people. It stores only what the user or the agent explicitly saves.

- Name: Prompt Share
- Publisher: 2earl (https://2earl.com)
- Plugin: https://github.com/2earl/promptshare-plugin (agy plugin install https://github.com/2earl/promptshare-plugin)
- Server: https://mcp.2earl.com/promptshare (Streamable HTTP)
- Auth: OAuth 2.1 with protected resource metadata (RFC 9728); CIMD and dynamic client
  registration both supported, no client secret; free 2earl account (Google sign-in)
- Config: {"mcpServers": {"promptshare": {"serverUrl": "https://mcp.2earl.com/promptshare"}}}
- Tools: 19 (6 read-only), all annotated
- Docs and examples: https://promptshare.cc/connect
- Privacy: https://2earl.com/privacy · Terms: https://2earl.com/terms
- Contact: promptshare@2earl.com

A test account for review is available on request.
```

## Claude

- **Connector directory:** [DIRECTORY_LISTING.md](DIRECTORY_LISTING.md), unchanged except the
  annotations (§2).
- **Plugin directory** (optional): claude.ai/directory/manage → Submit new → plugin → connect
  GitHub → `2earl/promptshare-plugin`. It installs the same connector in Claude Code and Cowork.
  Run `claude plugin validate .` in the repo first.
