# Records of processing activities (GDPR Art. 30)

Covers the 2earl account (login.2earl.com), the MCP gateway (mcp.2earl.com) and Prompt Share
(promptshare.cc), with the contact and report handling they share. Drawn up on 2026-12-17 from the
services' code and design documents. **Not legal advice.**

Not covered: 2earl Books, Meyl and any other service. Each needs its own entries.

Review this record when a service starts to store, share or keep data differently, together with the
[privacy policy](https://2earl.com/privacy).

## Controller

Ferhat Duendar (2earl). The postal address is in the
[imprint](https://2earl.com/imprint). Contact: legal@2earl.com. There is no joint controller and no
data protection officer. The supervisory authority is the Berlin Commissioner for Data Protection
and Freedom of Information.

## Processing as controller (Art. 30(1))

### 1. 2earl accounts and sign-in

| | |
|---|---|
| **Purpose** | Create accounts, sign people in, connect the apps and sites they approve, run organizations |
| **Legal basis** | Art. 6(1)(b); Art. 6(1)(f) for security emails and for the address of someone invited |
| **People** | Account holders; members of organizations; people invited |
| **Data** | Google account ID, email addresses, name; password hash; passkey public keys, encrypted authenticator secret, hashed recovery codes; sessions and known browsers (hashed identifiers, device name, shortened IP address); connected apps and their permissions; organizations, roles and groups; language; terms accepted |
| **Recipients** | Cloudflare (processor); apps and sites the person approves (own controllers); other members of the person's organization; Google as the sign-in provider (own controller). Have I Been Pwned gets five characters of a password's hash, which identify nobody |
| **Kept** | Until the account is deleted. Sessions 12 hours unused, 7 days at most; app connections 7 days unused, 90 days at most; email codes 2 days; known browsers about 400 days unseen. In full: login's DATA_PROTECTION.md §4 |

### 2. Security and error logs

| | |
|---|---|
| **Purpose** | Detect and investigate misuse; keep the services working |
| **Legal basis** | Art. 6(1)(f) |
| **People** | Account holders; visitors to login.2earl.com, for its error log |
| **Data** | Event, time, internal user ID, app; on login also a shortened IP address. The gateway adds the tool's name and outcome, never arguments or results. Prompt Share adds item IDs, never text |
| **Recipients** | Cloudflare (processor); for managed accounts, the organization |
| **Kept** | Security logs 90 days, re-keyed to a random ID when the account is deleted. Error log 7 days |

### 3. Passing assistants' requests through the gateway

| | |
|---|---|
| **Purpose** | Let an assistant the person approved use 2earl services |
| **Legal basis** | Art. 6(1)(b) |
| **People** | Account holders |
| **Data** | Requests and answers, in transit and not stored; the service gets the internal user ID, the app and the permissions |
| **Recipients** | Cloudflare (processor); the assistant's provider, which the person chose (own controller) |
| **Kept** | Not kept, apart from the log in activity 2 |

### 4. Prompts, skills and shared sessions

| | |
|---|---|
| **Purpose** | Store people's prompts, skills and session notes, share them as they choose, and give access through the website, assistants and the API |
| **Legal basis** | Art. 6(1)(b); Art. 6(1)(f) for looking up the address someone shares with and for limiting such lookups; Art. 9(2)(a) for special categories of data people choose to save, and Art. 6(1)(c) with Art. 7(1) for the record of that consent |
| **People** | Account holders; people whose address an item is shared with; anyone a person writes about |
| **Data** | Prompts and skills with earlier versions; for search by meaning (since 2026-12-18), a vector per prompt and skill made from its text, with a keyed hash of the owner instead of their ID and no text; handle; sessions, members, entries and briefs (text encrypted); tasks and who they are assigned to; addresses shared with; hashed invitation links; API tokens (hash, name, permissions, dates); website sessions; consent decisions |
| **Special categories** | Possible in free text, if the person saves them |
| **Recipients** | Cloudflare (processor); people the owner shares with or invites; for public items, every signed-in 2earl user or anyone on the web including search engines, as the owner chose; the assistant's provider |
| **Kept** | Until deleted by the person or with the account. Earlier versions: the newest 10 of each item, and 20 of a brief. Invitation links 7 days. API tokens until revoked or expired, 1 year at most. Address lookups that found nobody: 1 day |

### 4a. The feedback board

Since 2026-12-18 (DESIGN.md §9e).

| | |
|---|---|
| **Purpose** | Collect ideas and problems from users, let others vote on them, and answer them in public |
| **Legal basis** | Art. 6(1)(f): improving the service with its users |
| **People** | Account holders who post or vote |
| **Data** | Title and details of a post, its status, an admin's answer, the author's handle; who voted for which post |
| **Recipients** | Cloudflare (processor); anyone on the web can read posts that aren't hidden, with the author's handle |
| **Kept** | Until the author deletes the post, or with the account (posts and votes) |

### 5. Contact messages, reports and moderation

| | |
|---|---|
| **Purpose** | Answer messages; receive and decide reports of illegal content, and explain decisions |
| **Legal basis** | Art. 6(1)(c) with the Digital Services Act (Arts. 16–18); Art. 6(1)(f) for answering messages and enforcing the terms; Art. 6(1)(b) for messages about a contract |
| **People** | Anyone who writes or reports; people whose content is reported |
| **Data** | Name, email address, message, reported link and content, decision and reasons. Reports can concern suspected offences |
| **Recipients** | Cloudflare (processor: storage and email delivery); Google (the operator's mailbox); the police where Art. 18 DSA requires it |
| **Kept** | About 6 months after closing. Content under Art. 18 until the authorities have it |

### 5a. Checking prompts and skills with Claude

Since 2026-12-17 (LEGAL.md §6 item 10).

| | |
|---|---|
| **Purpose** | Find content that breaks the law or the terms, for a person to decide on; blocking clear cases automatically, each reviewed by a person |
| **Legal basis** | Art. 6(1)(f): keeping the service lawful and its users safe |
| **People** | Account holders who publish; anyone their text is about |
| **Data** | Title, description, tags and text of public prompts and skills (private ones only if switched on), sent without the author's ID or handle. Stored: verdict, reasons, short passages, tokens used per author and day |
| **Recipients** | Anthropic (processor, through its API); Cloudflare (processor) |
| **Kept** | Cleared 90 days, flagged or blocked about 6 months, deleted with the item. At Anthropic: 30 days by default, longer if flagged under its usage policy |

### 6. Delivering and protecting the websites

| | |
|---|---|
| **Purpose** | Deliver pages; fend off attacks and bots |
| **Legal basis** | Art. 6(1)(f) |
| **People** | Visitors |
| **Data** | IP address, time, address requested, browser details |
| **Recipients** | Cloudflare (processor) |
| **Kept** | By Cloudflare under its terms. The services keep no request logs, apart from login's error log (activity 2) |

### 7. Measuring page loads

| | |
|---|---|
| **Purpose** | See how often pages are opened and how fast they load (Cloudflare Web Analytics) |
| **Legal basis** | Art. 6(1)(f) |
| **People** | Visitors from outside the EEA, the United Kingdom and Switzerland. For the others Cloudflare doesn't add the script (setting "Enable, excluding visitor data in the EU", checked for 2earl.com and promptshare.cc on 2026-12-17) |
| **Data** | Page address without its query, referring page, loading times, country, kind of browser, operating system and device. No cookies, nothing stored in the browser. Runs on login; the content security policies of promptshare.cc and 2earl.com block the script |
| **Recipients** | Cloudflare (processor) |
| **Kept** | By Cloudflare: single measurements 7 days, then a sample; visible to us for 6 months |

### 8. Visitor statistics on the public pages

| | |
|---|---|
| **Purpose** | See how people find and use the public pages of promptshare.cc (Google Analytics 4 through Google Tag Manager, container `GTM-TSFH5THR`) |
| **Legal basis** | Consent, Art. 6(1)(a) GDPR and § 25(1) TDDDG. Asked on the public pages only; withdrawn at any time with "Cookie settings" in the footer |
| **People** | Visitors of the public pages who press Allow. Signed-in pages never load it (their content security policy blocks Google) |
| **Data** | Page address and title of public pages, referring page, a random client ID in the `_ga` cookies, shortened IP address, browser, device, country, interactions with the page |
| **Recipients** | Google Ireland Ltd. (processor, Google's data processing terms for Analytics) |
| **Kept** | The cookies up to 2 years; in Google Analytics as set by the owner (2 or 14 months) |

## Transfers outside the EU (Art. 30(1)(e))

| Recipient | Country | Safeguard |
|---|---|---|
| Cloudflare, Inc. | USA, and the location nearest to the visitor for handling a request | Data processing addendum, part of the self-serve agreement (§6.1): EU–US Data Privacy Framework, and the EU standard contractual clauses if that lapses. Databases and sign-in storage are created in the EU jurisdiction. The search index (Vectorize) offers no jurisdiction; it holds vectors and a keyed hash of the owner, no text, and Workers AI computes the vectors wherever Cloudflare runs it |
| Anthropic (activity 5a) | USA | EU standard contractual clauses, in its data processing addendum. Applies once the owner has accepted the commercial terms with it ([LEGAL.md](LEGAL.md) §6 item 10) |
| Google (activity 8) | USA | EU–US Data Privacy Framework (Google LLC is certified), and the EU standard contractual clauses in Google's data processing terms |
| Google (mailbox) | USA | EU–US Data Privacy Framework. See the open point in [LEGAL.md](LEGAL.md) §6 item 9 |

Apps, assistants and sites that a person connects are chosen by that person and act as their own
controllers.

## Processing for organizations (Art. 30(2))

| | |
|---|---|
| **Controllers** | Organizations that turned on managed accounts for their domain. The current list is login's `organizations` table, with their owners as contacts |
| **Processing** | Running, securing, deactivating and deleting their members' 2earl accounts and passing on the accounts' security log, under the [data processing terms](https://2earl.com/dpa) |
| **Transfers** | As above, through Cloudflare as sub-processor |
| **Security** | As below |

## Security measures (Art. 32)

- HTTPS only, with HSTS; strict content security policies; no third-party code on promptshare.cc.
- Session entries encrypted by the application with a key only the Worker holds; databases encrypted
  at rest by Cloudflare.
- Passwords, tokens, sessions and links stored only as hashes.
- A second factor required for moderation and administration.
- Every query limited to the caller's own account and memberships; rate limits.
- Deployments only from `main`, after automated tests, each approved by the owner; least-privilege,
  pinned build steps.
- Deletion across all services when an account is deleted; export on request in the account.
- Breach procedure: login's OPERATIONS.md §2.

Details: [THREAT_MODEL.md](THREAT_MODEL.md), and the threat models of
[login](https://github.com/2earl/login/blob/main/docs/THREAT_MODEL.md) and the
[gateway](https://github.com/2earl/mcp/blob/main/docs/THREAT_MODEL.md).
