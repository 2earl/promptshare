# Prompt Share: legal requirements

**Not legal advice.** This is an engineering checklist: what the law appears to require of a
service that hosts its users' content, and where each item is met. It was written from public
sources by someone who is not a lawyer. No lawyer reviews it (§6 item 4). It was
reviewed against its sources on 2026-11-09 (§8), for the service as it was then: before skills, items
on the open web and the REST API (2026-12-05).

Facts it relies on:
- the operator is an individual in Germany;
- the service is free;
- it qualifies as a **micro or small enterprise**: fewer than 50 people and under EUR 10 million
  turnover or balance sheet (Commission Recommendation 2003/361/EC).

## 1. What Prompt Share is, legally

- **Hosting service** under the Digital Services Act (DSA, Regulation (EU) 2022/2065): it stores
  content at its users' request. This covers prompts (private and public) and session entries.
- **Online platform** as well, as long as public prompts are visible to any signed-in user and
  sign-up is open: that is very likely "dissemination to the public", even behind sign-in. Shared
  sessions, closed groups joined by invitation, are not.

  Since 2026-12-05 prompts and skills can also be **public on the open web** (DESIGN §4.5):
  readable without an account and indexed by search engines. That is dissemination to the public
  without any doubt, so the stricter reading above now holds for those items in any case. The
  duties don't change (the platform duties already applied); what changes is reach: more
  reports from people without an account, and content that stays in search caches after it is
  made private or removed. Removing it from search results (Google's removal tool) is part of
  acting on a report about an item that was on the web.
- **Skills** (DESIGN §4b) are user content like prompts, with one difference that matters for the
  content rules: they are instructions an agent follows, often with tools. The terms forbid
  skills made to harm the person using them or others (exfiltrating data, deleting files,
  attacking systems), in the same list as malware.

  Whether a sign-in requirement changes the classification is not settled in the sources used
  here; this document assumes the stricter reading.
- **German digital service** under the Digitale-Dienste-Gesetz (DDG). The national authority for
  the DSA is the Bundesnetzagentur.

## 2. DSA duties and where they are met

| Article | Duty | Applies | Met by |
|---|---|---|---|
| 11 | Electronic point of contact for authorities, published, with languages | Yes | Contact page (§6 item 1) |
| 12 | Point of contact for users, not only automated | Yes | Contact page; the report form |
| 13 | Legal representative in the EU | No: established in the EU | |
| 14 | Terms that state content rules, moderation procedures and how decisions can be contested, in plain language | Yes | Terms (§5); enforced diligently and proportionately |
| 15 | Yearly transparency report | **No:** micro and small enterprises are exempt (Art. 15(2)) | Records kept anyway, so it can start if the exemption ends |
| 16 | Notice and action: an easy electronic way for **anyone** to report illegal content | Yes | DESIGN §8: report link and public form |
| 16(2) | The form collects the exact URL, a substantiated explanation, the reporter's name and email (not required for child sexual abuse offences), and a good-faith statement | Yes | Report form fields |
| 16(4)–(6) | Confirm receipt; decide timely, diligently and objectively; tell the reporter the decision and the redress options; say whether automated means were used | Yes | Receipt: the confirmation page with a reference. Decision: the moderation view prepares the email to the reporter, which the owner sends from their own mailbox (the free Workers plan can't email arbitrary addresses). Decisions on reports by a person, always |
| 17 | A statement of reasons to the affected user for every restriction: what, how long, facts, notice-based or not, automation, legal or contractual ground, redress | Yes | `moderation_decisions` → listed on the account page, each at `/decisions/:id` with every Art. 17(3) element and a contest form. It says whether the decision was automatic and whether Claude found the content (Art. 17(3)(c)) |
| 18 | Report suspected crimes threatening someone's life or safety to the authorities | Yes | §3 |
| 20–28 | Online-platform duties: internal complaint system, out-of-court settlement, trusted flaggers, misuse measures, interface transparency, statements to the Commission's database | **No** for micro and small enterprises (Art. 19), except Art. 24(3): give user numbers on request | A contest link anyway (DESIGN §8), as good practice |

## 3. Threats to life or safety (Art. 18)

If any content gives reason to suspect a criminal offence involving a threat to someone's life
or safety:
1. restrict the content at once;
2. inform the police at once. In Germany, the online reporting portal of the police of the state
   concerned, or `110` if it is urgent;
3. where the country concerned is unclear: the authorities in Germany (where Prompt Share is
   established), or Europol.

The moderation view has a "threat to life or safety" decision. It removes the content from view,
keeps it as evidence (retention never deletes it), and shows this procedure.

## 4. Records and retention

These periods are an assumption, chosen to support contesting and authorities' requests [to be
confirmed by a lawyer]:

| Record | Kept |
|---|---|
| Reports | 6 months after the decision |
| Moderation decisions (statement of reasons) | 6 months after the decision; then only counts by type |
| Content removed by moderation | Hidden at once; kept 6 months for contest and authorities, then deleted. Content under §3: until the authorities have it |
| Claude's evaluations (DESIGN §8a) | Cleared: 90 days. Flagged or blocked: 6 months. Deleted with the item |
| Reporter's name and email | With the report; deleted with it |

When an account is deleted, its reports and decisions stay for these periods with the user's ID
replaced (DESIGN §7.2).

## 5. Texts the website needs before public prompts

| Text | Required by | Content |
|---|---|---|
| **Imprint** (Impressum) | § 5 DDG | Name; postal address for service (a P.O. box is not enough); email; a second fast way to contact (usually a phone number). It must be reachable from every page |
| **Terms** | DSA Art. 14 | Who may use it (minimum age); what may not be posted; what moderation does and how decisions are contested; the three levels of visibility of prompts and skills (private and shared by email, all signed-in 2earl users, anyone on the web and search engines); licence users grant for public prompts and skills (copying by others; for the web, reading by anyone) |
| **Privacy policy** | GDPR Art. 13 | Controller; data (DESIGN §7); purposes and legal basis (performance of the contract, Art. 6(1)(b)); processors (Cloudflare); EU storage; retention; rights; that session content is encrypted; the authority to complain to |
| **Content rules** (part of the terms) | DSA Art. 14 | Plain list: illegal content, others' personal data without consent, credentials, malware, prompts or skills made to attack systems or people, or to act against the person who uses them |

All four are published on 2earl.com (2earl/website#6) and were reviewed on 2026-11-09 (§8).

## 6. Owner items

| # | Item | State |
|---|---|---|
| 1 | Contact address for DSA Art. 11 and 12 | **Done:** `legal@2earl.com` (Cloudflare Email Routing to the owner's mailbox). It is on the 2earl imprint and promptshare.cc's contact page |
| 2 | Imprint | **Exists** at `2earl.com/imprint`. Its scope covers "every other 2earl service that links to it", so promptshare.cc links to it from every page |
| 3 | Imprint gap: a second fast contact channel besides email | **Decided** by the owner: a contact form, not a phone number. Built in phase C1 at `promptshare.cc/contact`, emailed to the owner; linked from the 2earl imprint (2earl/website#6). An electronic form answered quickly is generally accepted as the alternative to a phone number, but this is not settled beyond doubt |
| 4 | Review of this list and the §5 texts | **Done** by Claude, 2026-11-09 (§8), by the owner's decision that no lawyer is available. Not legal advice; the owner carries the legal risk |
| 5 | Cloudflare data processing agreement | **Done:** no separate signature is needed on a self-serve account. Cloudflare's Self-Serve Subscription Agreement (§6.1) includes its [data processing addendum](https://www.cloudflare.com/cloudflare-customer-dpa/), version 6.4 of 2026-04-03, with the EU standard contractual clauses and the EU–US Data Privacy Framework (checked 2026-12-17). An Enterprise contract would need its own check |
| 6 | Records of processing (GDPR Art. 30) | **Done:** [RECORDS_OF_PROCESSING.md](RECORDS_OF_PROCESSING.md), 2026-12-17. Meyl, 2earl Books and other services need their own |
| 7 | Terms and privacy policy on 2earl.com cover Prompt Share; imprint links the contact form | **Done:** 2earl/website#6, merged 2026-11-09 |
| 8 | Terms cover skills, items on the open web, API tokens, passwords and automatic blocking | **Done** 2026-12-18: the terms replace those of 14 November for every account. No 30 days' notice, because every account so far is the owner's or a test account (owner, 2026-12-18). From the first other account on, material changes need that notice again (terms §13) |
| 9 | The mailbox that receives contact messages and reports | **Open:** the owner confirms that Google hosts it under a data processing agreement. Google includes one in its Workspace plans, also in Workspace Personal for a gmail.com address; none was found for a free Gmail account. Otherwise move the mailbox to a provider that offers one |
| 10 | Claude evaluates content (DESIGN §8a), with Anthropic as a processor | (a) The privacy policy names Anthropic for public items (§5: purpose, data, retention; §7: safeguard): **done** 2026-12-18. **Open:** the owner confirms that Anthropic's commercial terms with their data processing addendum apply to the API account. (b) Automatic blocking: **done** 2026-12-18, terms §8 and privacy policy §5 and §10 describe it, the review by a person and the contest (DSA Art. 14(1), 17(3)(c)). (c) Before "Also private ones" is on: the privacy policy must say private text is sent to Anthropic. Consider whether the consent for special categories (Art. 9(2)(a)) must name it too |
| 11 | Cloudflare Web Analytics | **Done:** named in the privacy policy (§2) since 18 December 2026. Keep the setting "Enable, excluding visitor data in the EU" for 2earl.com and promptshare.cc: the policy promises it, and including EU visitors would raise the question of consent (§ 25 TDDDG) |
| 12 | Google Analytics through Google Tag Manager (`GTM-TSFH5THR`, DESIGN §9f) | **Open, before deploying:** the privacy policy on 2earl.com must name Google (Ireland) as recipient, the purpose, the cookies, consent as the legal basis (Art. 6(1)(a) GDPR, § 25(1) TDDDG), the transfer to the USA (EU–US Data Privacy Framework), retention, and how to withdraw ("Cookie settings" in the footer). The owner accepts Google's data processing terms in Google Analytics, sets data retention, and keeps advertising features (Google signals, ads personalisation) off: the site asks only about measuring. The banner's Allow and Decline are equal; nothing loads before Allow |

## 8. Review, 2026-11-09

Claude checked 2earl/website#6 (privacy policy, terms, imprint) and Prompt Share's code against
§2–§5. Not legal advice.

| Requirement | Met by | Check |
|---|---|---|
| DSA Art. 11, 12: points of contact, languages | Imprint: `legal@2earl.com`, English and German | ✓ |
| DSA Art. 14: content rules, moderation, measures, complaints, automation, plain language | Terms §7–§8 | ✓ |
| DSA Art. 16: notice mechanism with the 16(2) elements, confirmation, decision to the notifier | `/report`; confirmation page; decision email prepared for the owner | ✓. The notifier is told the decision by the owner's own email, which depends on the owner sending it |
| DSA Art. 17: statement of reasons with every 17(3) element | `/decisions/:id` | ✓ |
| DSA Art. 18: threats to life or safety | "Threat" decision; procedure shown; evidence kept | ✓ |
| § 5 DDG: name, address, email, second fast channel | Imprint; contact form | ✓, with the risk below |
| GDPR Art. 13: controller, purposes, legal bases, recipients, transfers, retention, rights, authority | Privacy policy §1–§10 | ✓ |
| § 25 TDDDG: only strictly necessary cookies, or consent | promptshare.cc sets session and sign-in cookies only; Google Analytics' cookies only after Allow on a public page (§6 item 12) | ✓ |

**Remaining risks**, for the owner to accept or change:

1. **Special categories of data (GDPR Art. 9).** *Addressed:* explicit consent (Art. 9(2)(a)) is
   asked once after the first website sign-in, recorded with its wording's version, optional, and
   withdrawable on the account page; assistants note the question until it is answered.
   *Remaining:* a user who declines may still save such data; Prompt Share can't detect it.
   Someone who uses only an assistant and never the website is reminded, not asked.
2. **Contact form instead of a phone number** (§ 5 DDG). Accepted by the courts as an alternative
   when answered quickly; not settled beyond doubt. *Addressed:* the owner is emailed at once,
   and reminded if a message is still open after 30 minutes. Answering stays the owner's task.
3. **Notifying reporters** (Art. 16(4), 16(5)). *Addressed:* a switch on the moderation page
   sends the confirmation of receipt and the decision automatically from noreply@promptshare.cc
   (needs Workers Paid and promptshare.cc onboarded to Email Sending). Off, the owner sends the
   prepared email from their own mailbox: opened in a mail app, or copied from the page. Receipts are capped at 3 per address a day, so the form can't be used to mail
   strangers. The emails carry the same design as the web pages and as login.2earl.com's emails
   (`src/mail.ts`): plain text and HTML with the same words, light and dark, no images, remote
   fonts or tracking; only promptshare.cc and 2earl.com addresses become links, so a reported URL
   or an explanation can't put someone else's link in our email.
4. **Micro-enterprise exemptions** (Art. 15, 19) hold only while 2earl stays a micro or small
   enterprise; the yearly transparency report and the online-platform duties apply otherwise.
5. **Age.** Users must be 16 (terms §3); there is no age check. That is common, and the GDPR's
   consent age doesn't apply because processing rests on the contract.
6. **Terms changes.** The terms promise email notice 30 days before material changes. Sign-up
   is open (checked 2026-12-05), so material changes need that notice.

## 9. Review, 2026-12-17

Claude checked what was added since §8 (skills, items on the open web, the REST API, and passwords on
login) against §2–§5. Not legal advice.

| Requirement | Met by | Check |
|---|---|---|
| DSA Art. 14: terms cover the new content | Terms §6–§7 described prompts for signed-in users only | Fixed in 2earl/website#50; earlier accounts once the notice has run (§6 item 8) |
| DSA Art. 16: reports about skills and items on the web, also without an account | Report link on `/p/…` and `/s/…`; `/report` is public | ✓ |
| DSA Art. 16, 17: acting on a reported skill | Private at once, off the web and the sitemap, can't be public again; statement of reasons (`visibility-and-skills.test.ts`) | ✓. Search engines' copies: §1 |
| GDPR Art. 13: privacy policy | It named neither skills, the open web, API tokens, passwords nor known browsers | Fixed in 2earl/website#49 |
| GDPR Art. 9(2)(a): consent names what it covers | The wording named prompts and shared sessions, not skills | Fixed: wording version 2; people are asked again |
| GDPR Art. 15, 17, 20: export and deletion | Both include skills, versions, shares and API tokens (`src/account.ts`) | ✓ |
| § 25 TDDDG and third parties | No third-party resource loads on promptshare.cc: the SaaSCity badge is served from our own copy (#83) | ✓ |
| GDPR Art. 5(1)(e), 17: content removed by moderation is deleted after about 6 months | Its earlier versions stayed until the account was deleted | Fixed 2026-12-18: the daily clean-up deletes them with the item (`moderationCleanup`) |
| GDPR Art. 13: measuring page loads, AI training on items on the open web (`robots.txt`), the bot check's cookie | Missing from the privacy policy | Fixed in the privacy policy of 18 December 2026 |

## 7. Sources

- Regulation (EU) 2022/2065 (Digital Services Act), Arts. 11–28.
- BIPT, "Providers of online intermediary services":
  https://bipt.be/consumers/digital/the-digital-services-act-dsa/providers-of-online-intermediary-services
- IHK Aachen, "Impressumspflicht im Internet" (§ 5 DDG):
  https://www.ihk.de/aachen/recht/rechtsinformationen/aktuelle-dokumente-zum-thema-recht/impressumspflicht-im-internet-607352
- Commission Recommendation 2003/361/EC (micro and small enterprises).
