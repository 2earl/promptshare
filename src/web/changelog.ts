/**
 * The public changelog at /changelog (docs/DESIGN.md §9e): what changed for people using Prompt
 * Share, newest first. Each change that people can notice adds a line here in the same pull
 * request; Turkish is in src/web/locales/tr.ts like every other sentence.
 */

export interface ChangelogEntry {
  /** The day it went live (UTC), YYYY-MM-DD. */
  date: string;
  title: string;
  changes: string[];
}

export const CHANGELOG: readonly ChangelogEntry[] = [
  {
    date: '2026-12-18',
    title: 'Search by meaning, a changelog and a feedback board',
    changes: [
      'Search finds prompts and skills by what they mean, not only by the words in them: “help me write a cover letter” finds a prompt called “Job application letter”. It works in English, Turkish and many other languages, on the website, in assistants and in the API.',
      'This changelog: every change people can notice, newest first.',
      'A public feedback board: post ideas and problems, vote for the ones you want, and see what is planned, started and done.',
      'Prompt Share is listed on the LobeHub MCP Marketplace.',
    ],
  },
  {
    date: '2026-12-17',
    title: 'A new look, and Claude checks what is published',
    changes: [
      'A new look: prompt variables you can fill in on the page, prompts and skills as cards, a tab for each assistant, and a light, dark or automatic theme.',
      'Claude, an AI model by Anthropic, checks public prompts and skills against the content rules in the background. Publishing doesn’t wait for it.',
      'A page that compares Prompt Share with browser extensions, built-in Projects and local files.',
      'A guide for adding Prompt Share to Docker MCP Toolkit.',
      'Prompt Share is listed in the official MCP Registry and on Glama.',
    ],
  },
  {
    date: '2026-12-08',
    title: 'ChatGPT',
    changes: ['A walkthrough video for connecting ChatGPT, and an app bundle for OpenAI.'],
  },
  {
    date: '2026-12-05',
    title: 'Skills, three levels of visibility and the REST API',
    changes: [
      'Skills: save SKILL.md files, install them in Claude Code or any agent that reads them, share them and publish them.',
      'Prompts and skills can be private, public for 2earl users, or public on the web.',
      'A REST API with personal tokens, for scripts and automation.',
      'A guide for each assistant: Claude, Claude Code, ChatGPT, Codex, Gemini, Gemini CLI, Antigravity, Cursor and VS Code.',
      'Earlier versions of skills are kept, as for prompts.',
    ],
  },
  {
    date: '2026-11-24',
    title: 'Turkish',
    changes: ['The website in Turkish. It follows your 2earl account’s language.'],
  },
  {
    date: '2026-11-09',
    title: 'Prompt Share starts',
    changes: [
      'Save prompts from any assistant and use them in every other one, with {{variables}} and earlier versions.',
      'Shared sessions: hand a conversation’s brief, decisions and open tasks to another chat, assistant or person.',
      'Share a private prompt with people by email.',
      'The website at promptshare.cc, with reports and statements of reasons for moderation.',
    ],
  },
];

/** The date the site last changed, for the sitemap and the page. */
export const CHANGELOG_UPDATED = CHANGELOG[0]?.date ?? '2026-12-18';
