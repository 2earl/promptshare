# Prompt Share: Claude connector directory listing

What to enter at [claude.ai/directory/manage](https://claude.ai/directory/manage) → **Submit
new** → **MCP connector**, step by step. The owner submits. Requirements checked against
Anthropic's docs on 2026-11-09:
- [Submit a connector](https://claude.com/docs/connectors/building/submission)
- [Review criteria](https://claude.com/docs/connectors/building/review-criteria)
- [Software Directory Policy](https://support.claude.com/en/articles/13145358-anthropic-software-directory-policy)

## Before submitting

| Requirement | State |
|---|---|
| Remote server over HTTPS | ✓ `https://mcp.2earl.com/promptshare` |
| OAuth 2.0 | ✓ login.2earl.com; Claude registers itself (no client ID to enter) |
| Every tool has a `title` and `readOnlyHint` or `destructiveHint` | ✓ checked by a test (`tools.test.ts`) |
| Tool descriptions say what the tool does, never how Claude should behave | ✓ reviewed 2026-12-17; a test refuses known phrasings (`tools.test.ts`) |
| Tested as a custom connector in Claude | ✓ by the owner; **call every tool once more before submitting**, including the S2 and S3 tools |
| Public documentation with ≥ 3 working examples and troubleshooting (policy 3C, 3E) | ✓ https://promptshare.cc/connect; a test checks every tool is on it |
| Privacy policy | ✓ https://2earl.com/privacy |
| **Anyone can sign up** | ✓ sign-up is open (checked 2026-12-05); keep it open while listed |
| **Test account with sample data for reviewers** (policy 3D) | Owner: make a test account on login.2earl.com/admin/invitations ("Claude review") and seed it ([DIRECTORIES.md](DIRECTORIES.md#shared-prerequisite-a-reviewer-account)) |
| Paid Claude plan for the submitting account | Owner to confirm |

## 1. Connection

- URL: `https://mcp.2earl.com/promptshare`
- Users connect to different URLs: **no**

## 2. Tools

Synced from the server: 33 tools. Read-only (12): `search_prompts`, `get_prompt`,
`list_prompt_versions`, `search_skills`, `get_skill`, `list_skill_versions`, `list_tags`,
`list_shares`, `get_publish_link`, `list_sessions`, `load_session`, `search_session`. The other 21
change data. Of those, `destructiveHint: true` marks the 10 whose outcome can't be undone:
deleting a prompt, a skill, a session or an entry, unpublishing a prompt or a skill, stopping a
share, removing an item shared with you, renaming a session and replacing its brief. Saving,
copying, adding entries, task updates and versioned changes are `destructiveHint: false`.
`openWorldHint` is true only for the four tools that can change a public prompt or skill
(`update_prompt`, `restore_prompt_version`, `update_skill`, `restore_skill_version`).

**Sync from server** also fills in the submitting account's own prompts as prompt names. Remove
them and keep only `resume_session`: other users don't have them, and some may be private.

Other directories (ChatGPT,
Codex, Gemini, Antigravity): [DIRECTORIES.md](DIRECTORIES.md).

## 3. Listing

**Server name** (12/100)

```
Prompt Share
```

**One-liner** (126/200)

```
Keep the prompts you reuse and the notes you want to keep, use them from any assistant, and share them with people you choose.
```

**Description** (1683/2,000). It must name what the tools delete and whose access they change: the
review of 2026-12-17 sent the listing back because it didn't. Update it when a tool is added.

```
Prompt Share keeps the prompts, skills (SKILL.md files) and shared sessions (notes, decisions, questions and tasks) you choose to save, alone or with people you invite, for use in any assistant that connects to it.

What its tools can do
- Read: search and open your own, shared and public prompts and skills, and your sessions. List tags, earlier versions and the email addresses you shared an item with.
- Save and change: save, edit, copy and restore prompts and skills. Create and rename sessions, add entries, replace a session's brief, assign and close tasks. Members see what is added to a session. Edits to an item that is already public are visible to everyone at once.
- Delete, permanently: your prompts and skills; a session you own, with every entry, for every member; entries you wrote, or any entry in a session you own.
- Change access, only to reduce it: make a public prompt or skill private again, stop sharing one with a person, or remove an item someone shared with you from your list.

What its tools can't do
- Publish, share with someone new, or invite people. You do that yourself on promptshare.cc; Claude can only give you the link to the page where you confirm publishing.
- Make payments.
- Read your chat history. Prompt Share stores only what you or your assistant explicitly save, and keeps no profile of you.

Text written by other people (public or shared items, other members' entries) reaches Claude marked as theirs.

Your data
- Session entries are encrypted. You can download or delete everything from your 2earl account.
- Hosted on Cloudflare in the EU.

You need a free 2earl account: sign in with Google or a code by email when you connect.
```

**Permissions summary**

```
Reads, saves and edits the prompts, skills and shared sessions in your 2earl account, and reads public ones and those shared with you. Can permanently delete your prompts and skills, sessions you own (for every member) and session entries. Can reduce access: make a public item private, stop sharing it with a person, or remove an item shared with you. Cannot publish, share with someone new, invite people or make payments.
```

| Field | Value |
|---|---|
| Categories (1–5) | Productivity, Collaboration (pick the closest the portal offers) |
| Documentation URL | https://promptshare.cc/connect |
| Privacy policy URL | https://2earl.com/privacy |
| Support contact | promptshare@2earl.com (routes to the owner) |
| Icon | [`docs/listing/icon-512.png`](listing/icon-512.png): the 2earl mark with Prompt Share's prompt bubble, 512 × 512 PNG (the site's `public/favicon.svg` is the same drawing) |
| URL slug | `prompt-share`. **Permanent once published** |

## 4. Use cases

Primary use cases:
1. Save a prompt from a conversation and reuse it later, in Claude or another assistant.
2. Keep a project's brief, decisions and open questions in a shared session, and pick it up in a
   new chat or another assistant.
3. Work on a shared session with invited people: each person's assistant adds entries, answers
   questions and marks tasks done.
4. Find and copy prompts other users published or shared with you.

Before connecting, users need: a free 2earl account (Google or a code by email at login.2earl.com).

Reads and writes: **both**.

## 5. Company

| Field | Value |
|---|---|
| Company name | 2earl |
| Website | https://2earl.com |
| Primary contact | The owner's name and email (not in this public repository) |

## 6. Authentication

- Authentication requirement: **required**.
- Method: OAuth 2.0 through the server's own authorization server (login.2earl.com), with
  Protected Resource Metadata. Claude registers itself; there is **no client ID or secret to
  enter**.

## 7. Data handling

| Question | Answer |
|---|---|
| Whose API | Our own (first-party): Prompt Share and the gateway run on 2earl's Cloudflare account, on 2earl's domains |
| Personal health data | Not designed for it. Users may choose to save it; promptshare.cc asks for explicit consent (GDPR Art. 9(2)(a)) and assistants show a note until the user answers. Say so if the portal has a free-text field; otherwise answer **no** only if the portal's question is about the connector's purpose |
| Sponsored content | No |

## 8. Test & launch

Reviewer instructions, to paste in the portal (the test account seeded as in DIRECTORIES.md):

```
1. In Claude, add the connector https://mcp.2earl.com/promptshare. On 2earl's sign-in page,
   choose "App reviewers: sign in with a test account" (https://login.2earl.com/login/test) and
   enter the username and password from the credentials field. No second factor is asked.
2. On the consent page, tick all three permissions.
3. The account holds two private prompts ("Code review", "Meeting notes") and the session
   "Reviewer demo" with a brief, a decision, an open question and an open task.
4. Try: "Find my prompt about code review", "Load my Reviewer demo session and tell me what's
   open", "Add a decision to Reviewer demo: ship on Friday", "Mark the open task done",
   "Search Reviewer demo for the venue".
5. The website https://promptshare.cc shows the same account (Sign in with 2earl, then the
   test account link).
```

Confirm you ran every tool as a custom connector in Claude.

## 9. Compliance

All seven acknowledgments are required. How Prompt Share meets each, for answers or reviewer
notes:

| Acknowledgment | Prompt Share |
|---|---|
| Directory guidelines | This page; annotations and descriptions are tested |
| First-party API usage | Only 2earl's own services, on 2earl's domains |
| Financial transactions | None |
| AI media generation | None |
| Prompt injection | Descriptions only describe. Text by other users reaches Claude inside a random-boundary block marked "written by another 2earl user". Publishing, sharing and inviting are not tools |
| Conversation data collection | Stores only what the user or their assistant explicitly saves with a tool call. No chat history, memory or files are read; no profiles are built. Policy 1G is the closest rule: Prompt Share is user-directed storage, like a notes app, and the listing says so |
| Public documentation | https://promptshare.cc/connect |

## Risks for the review

1. **Policy 1G** ("must not persistently store or use conversation content to build user
   profiles, or attempt to make any changes to Claude's behavior across sessions"). Prompt Share
   stores what users ask it to store, across sessions, by design. The listing, the docs and the
   tool descriptions say "only what you save" and avoid "memory". A reviewer could still read
   1G strictly. If rejected for it, the answer is the user-directed storage argument, through
   `mcp-review@anthropic.com`.
2. **Invite-only sign-up** (above).
3. **Free-plan CPU limit (10 ms)**: a reviewer running `search_session` or loading a large session
   may hit "exceeded resource limits". The reviewer demo session should stay small.
