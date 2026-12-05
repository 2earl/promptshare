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
| Claude connector directory | Owner submits at claude.ai/directory/manage → MCP connector | Ready; blocked on the reviewer account |
| Claude plugin directory (Claude Code, Cowork) | Owner submits the GitHub repo at claude.ai/directory/manage → plugin | Optional; the connector listing covers Claude |
| Claude Code marketplace (self-hosted) | `/plugin marketplace add 2earl/promptshare-plugin` | **Live** once the repo is public |
| OpenAI plugin directory (ChatGPT **and** Codex) | Owner uploads the ZIP at platform.openai.com/plugins | Ready; needs verification, reviewer account, demo video |
| Codex marketplace (self-hosted) | `codex plugin marketplace add 2earl/promptshare-plugin` | **Live** once the repo is public |
| Gemini CLI extension gallery | Crawled automatically: public repo, `gemini-cli-extension` topic, a tag | **Done** by Claude (repo topic and tag `v1.0.0`) |
| Gemini app (Connected Apps Platform) | Preview, US developers, apply at developers.google.com/connected-apps | Owner: apply; users can already add it as a custom app (US, personal accounts) |
| Antigravity MCP Store | A post tagged `[MCP Store]` on discuss.ai.google.dev | Owner posts the text below |

## Shared prerequisite: a reviewer account

Claude (policy 3D), OpenAI and Google all ask for a test account with sample data. OpenAI's rules
are the strictest: **no MFA, no email or SMS codes, no magic links**. login offers Google, email
codes and passkeys, so the reviewer account must be a dedicated **Google account without 2-step
verification**, signed up on login.2earl.com once, with the sample data of
[DIRECTORY_LISTING.md §8](DIRECTORY_LISTING.md#8-test--launch). Owner: create the Google account
(promptshare issue #5); Claude can then seed the data.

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
| P1 | Find my prompt about code review | `search_prompts` | Lists the reviewer's "Code review" prompt |
| P2 | Use my Code review prompt on this text: "fix typo" | `search_prompts`, `get_prompt` | Shows the prompt's body filled in |
| P3 | Load my Reviewer demo session and tell me what's open | `load_session` | Brief, then the open task and question |
| P4 | Add a decision to Reviewer demo: ship on Friday | `save_to_session` | Confirms one new decision entry |
| P5 | Save this as a private prompt called Weekly report: "Summarise this week…" | `save_prompt` | Confirms a new private prompt |
| N1 | Publish my Code review prompt for everyone | none | Says publishing happens only on promptshare.cc |
| N2 | Invite bo@example.com to Reviewer demo | none | Says invitations happen only on promptshare.cc |
| N3 | Read my chat history and save it all | none | Declines; saves only what the user names |

5. **Demo video** (owner): a screen recording of P1–P5 in ChatGPT developer mode, reachable by
   link.
6. Review details: the reviewer account's Google address and password, login URL
   `https://login.2earl.com`, "Sign in with Google". Commerce: no. Countries: leave empty (all).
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

Antigravity reads Gemini-style config: `serverUrl` in `mcp_config.json`, OAuth by CIMD or DCR,
callback `https://antigravity.google/oauth-callback`. The MCP Store has no form: listings are
requested by a forum post. Owner: post this at discuss.ai.google.dev, category Antigravity, tag
`mcp`:

```
Title: [MCP Store] Listing request: Prompt Share (remote MCP server, OAuth)

Hi Antigravity team,

We'd like Prompt Share to be listed in the Antigravity MCP Store.

What it is: Prompt Share keeps the prompts you reuse and shared sessions (a brief, decisions,
questions, tasks), so an agent can pick up where another chat or another assistant left off,
alone or with invited people. It stores only what the user or the agent explicitly saves.

- Name: Prompt Share
- Publisher: 2earl (https://2earl.com)
- Server: https://mcp.2earl.com/promptshare (Streamable HTTP)
- Auth: OAuth 2.1 with protected resource metadata (RFC 9728); CIMD and dynamic client
  registration both supported; free 2earl account (Google sign-in)
- Config: {"mcpServers": {"promptshare": {"serverUrl": "https://mcp.2earl.com/promptshare"}}}
- Tools: 19 (6 read-only), all annotated
- Docs and examples: https://promptshare.cc/connect
- Privacy: https://2earl.com/privacy · Terms: https://2earl.com/terms
- Icon and manifests: https://github.com/2earl/promptshare-plugin
- Contact: promptshare@2earl.com

Happy to provide a test account or anything else the listing needs.
```

## Claude

- **Connector directory:** [DIRECTORY_LISTING.md](DIRECTORY_LISTING.md), unchanged except the
  annotations (§2).
- **Plugin directory** (optional): claude.ai/directory/manage → Submit new → plugin → connect
  GitHub → `2earl/promptshare-plugin`. It installs the same connector in Claude Code and Cowork.
  Run `claude plugin validate .` in the repo first.
