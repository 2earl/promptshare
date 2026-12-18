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
| Claude Code marketplace (self-hosted) | `/plugin marketplace add 2earl/promptshare-plugin` | **Live** |
| OpenAI plugin directory (ChatGPT **and** Codex) | Owner uploads the ZIP at platform.openai.com/plugins | Ready; needs verification, test account, demo video |
| Codex marketplace (self-hosted) | `codex plugin marketplace add 2earl/promptshare-plugin` | **Live** |
| Gemini CLI extension gallery | Crawled automatically: public repo, `gemini-cli-extension` topic, a tag | **Done** by Claude (repo topic and tag `v1.0.0`) |
| Gemini app (Connected Apps Platform) | Preview, US developers, apply at developers.google.com/connected-apps | Owner: apply; users can already add it as a custom app (US, personal accounts) |
| Antigravity Marketplace and MCP Store | Partner intake form (forms.gle/2EX5RFYPoJe1UgxR9) | **Submitted** by the owner on 2026-12-17; waiting for Google |
| Official MCP Registry (registry.modelcontextprotocol.io) | `server.json` in 2earl/promptshare-plugin, published by its `mcp-registry` workflow | **Live** since 2026-12-17 as `io.github.2earl/promptshare`, version 1.0.0 |
| GitHub MCP Registry (github.com/mcp; Copilot and VS Code) | Must be in the official registry first; then GitHub adds it by hand, on request to partnerships@github.com | **Requested** by email on 2026-12-17; waiting for GitHub |
| awesome-remote-mcp-servers (github.com/punkpeye) | Pull request; needs a Glama connector and a link to it on our website | Entry ready; submitted once the start page links to `glama.ai/mcp/connectors/com.2earl.mcp/prompt-share`. Keep that link |
| LobeHub MCP Marketplace (lobehub.com/mcp) | `lhm` CLI (`@lobehub/market-cli`): owner logs in and connects GitHub in the browser, then `plugin publish`/`plugin update` from `lhm.plugin.json` in 2earl/promptshare-plugin | **Live** since 2026-12-18 as `2earl-promptshare` (lobehub.com/mcp/2earl-promptshare), version 1.0.0, claimed by FerhatDundar |
| Docker MCP Catalog (hub.docker.com/mcp) | Was a pull request to docker/mcp-registry | **Closed:** Docker archived the repo on 2026-12-16 and named no replacement. Docker users can add Prompt Share from the Official MCP Registry (below) |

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
   secret. Then **Scan Tools**: 33 tools, 12 read-only.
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
only for deletions, unpublishing, stopping a share, removing an item shared with you, renaming a
session and replacing its brief; `openWorldHint: true` only for the four tools that can change a
public prompt or skill (`update_prompt`, `restore_prompt_version`, `update_skill`,
`restore_skill_version`). Justification for destructive tools: "Deletes or replaces the user's own data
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

The repo is an Antigravity plugin: `.antigravity-plugin/plugin.json` (it takes precedence over the
root `plugin.json`, which is OpenAI's), `mcp_config.json`, and `assets/antigravity-logo.png`
(square, transparent padding). Anyone can install it now with
`agy plugin install https://github.com/2earl/promptshare-plugin`, then `/plugin` → promptshare →
**Sign in**.

**Listing.** One route for both the Marketplace and the MCP Store: Google's partner intake form,
https://forms.gle/2EX5RFYPoJe1UgxR9. The Antigravity team answers `[MCP Store]` forum posts by
pointing to the form, so there is nothing to post. The owner submitted it on 2026-12-17. Google
publishes no criteria or timing; status updates go to the contact email.

**Validation** (2026-12-17, `agy` 1.5.29): `agy plugin validate` passes with no errors and four
warnings, about `.mcp.json`, `mcp.json`, the root `plugin.json` and `GEMINI.md`. They are expected in
a repo that serves several tools; they also make `--strict` fail.

What the form was given:

| Field | Answer |
|---|---|
| Company, website | 2earl, https://2earl.com |
| Contact and public support | promptshare@2earl.com |
| Documentation | https://promptshare.cc/connect |

```
Prompt Share keeps the prompts and skills you reuse, plus shared sessions (a brief, decisions, questions, tasks), so an agent can pick up where another chat or assistant left off, alone or with invited people. Remote MCP server over Streamable HTTP with OAuth 2.1 (CIMD and dynamic client registration), 33 annotated tools. Tools can save, edit and permanently delete the user's own items and make public ones private; they can't publish, share with someone new or invite people. Plugin repository: https://github.com/2earl/promptshare-plugin
```

**Commitments made in the form**, to keep when the plugin changes:
- no default-on, unscoped data egress (such as hooks that upload prompts or tool outputs);
- no overriding a user's local customizations with remote instructions;
- no silent host changes or hidden behavior (installing binaries without permission, auto-approving
  tool calls, withholding tool details).

## Official MCP Registry

`io.github.2earl/promptshare`, published on 2026-12-17. Other directories and clients copy from
this registry. It is still in preview, so its data may be reset; publish again if that happens.

- **Update:** edit `server.json` in 2earl/promptshare-plugin, raise its `version`, merge to main. The
  `mcp-registry` workflow validates on the pull request and publishes on the merge, signing in with
  GitHub OIDC (no stored secret). A published version can't be changed.
- **Check:** `curl 'https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.2earl/promptshare'`
- **Hide a version:** `mcp-publisher status --status deleted io.github.2earl/promptshare <version>`.
  The record stays. `mcp-publisher login github` can't sign in for an organization; use a token with
  `read:org` (`--token`), or run it in GitHub Actions with OIDC.

## GitHub MCP Registry

[github.com/mcp](https://github.com/mcp) is a separate, curated list, which Copilot and VS Code
install from. GitHub publishes no criteria or timing. Once a server is added, new versions sync from
the official registry.

- **Requested** on 2026-12-17 by email to partnerships@github.com, from the owner's Gmail, where any
  reply arrives. The email offers GitHub a test account (see the prerequisite above).
- **Check:** `curl 'https://api.mcp.github.com/v0.1/servers?search=promptshare'`. Empty on 2026-12-17.
- **If there is no answer** by early January: post the request in
  [github/github-mcp-server discussion #1257](https://github.com/github/github-mcp-server/discussions/1257),
  with the registry name, version, endpoint, repository and licence.

## Docker

**No listing possible.** The Docker MCP Catalog took entries as pull requests to
[docker/mcp-registry](https://github.com/docker/mcp-registry). Docker archived that repo on
2026-12-16, so it takes no pull requests or issues. Checked on 2026-12-17: no announcement or
successor found, and Docker's docs still point to the archived repo. Nothing was submitted.

**If it reopens:** the entry is `servers/<name>/` with `server.yaml` (`type: remote`,
`streamable-http`, OAuth), `tools.json` (`[]`) and `readme.md` (a link to the docs). Docker's
pull request template asks for an open-source licence. This repo is proprietary, so submit
2earl/promptshare-plugin (MIT) and say that the hosted service is closed. Reviewers need a test
account (above).

**Works without a listing.** Docker's MCP Toolkit can load Prompt Share from the Official MCP
Registry. Tested on 2026-12-17 with Docker Desktop 4.84.0 on macOS (`docker mcp` v0.43.3): sign-in
completed, and the gateway loaded 33 tools and 13 prompts.

```
docker mcp catalog create promptshare:latest --title "Prompt Share" --server https://registry.modelcontextprotocol.io/v0/servers/io.github.2earl%2Fpromptshare
docker mcp profile create --name promptshare --server catalog://promptshare:latest/io-github-2earl-promptshare
docker mcp oauth authorize io-github-2earl-promptshare
docker mcp client connect cursor --profile promptshare
```

The catalog is needed: with the registry address given straight to `profile create`, `oauth
authorize` fails with "not found in any catalog". The catalog pins the version that was current
when it was made.

## Claude

- **Connector directory:** [DIRECTORY_LISTING.md](DIRECTORY_LISTING.md), unchanged except the
  annotations (§2).
- **Plugin directory** (optional): claude.ai/directory/manage → Submit new → plugin → connect
  GitHub → `2earl/promptshare-plugin`. It installs the same connector in Claude Code and Cowork.
  Run `claude plugin validate .` in the repo first.
