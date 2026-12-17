import { z } from 'zod';
import { PROMPT_LIMITS } from '../prompts';
import { ENTRY_KINDS, SESSION_LIMITS } from '../sessions';
import { SKILL_LIMITS } from '../skills';

/**
 * The REST API's request and response shapes (docs/DESIGN.md §6b). Requests are checked with
 * them; the OpenAPI document is generated from them, so the two can't disagree.
 */

const iso = z.string().describe('Date and time, ISO 8601, UTC.');
const visibility = z
  .enum(['private', 'users', 'web'])
  .describe(
    'private: you and the people you shared it with. users: every signed-in 2earl user. web: anyone.',
  );
const status = z
  .enum(['active', 'restricted', 'removed'])
  .describe('Set by moderation: restricted items stay private; removed ones are hidden.');

export const Prompt = z
  .object({
    id: z.string(),
    mine: z.boolean().describe('Yours (you can change it).'),
    title: z.string(),
    description: z.string(),
    body: z.string().describe('The prompt; `{{name}}` or `{{name=default}}` are variables.'),
    tags: z.array(z.string()),
    models: z.array(z.string()).describe('Assistants or models it was written for.'),
    visibility,
    status,
    copiedFrom: z.string().nullable(),
    author: z.string().nullable().describe('The author’s handle.'),
    sharedWithYou: z.boolean(),
    shareCount: z.number().describe('Yours: how many people you shared it with.'),
    variables: z.array(z.object({ name: z.string(), default: z.string().optional() })),
    createdAt: iso,
    updatedAt: iso,
  })
  .meta({ id: 'Prompt' });

export const PromptSummary = Prompt.omit({ body: true }).meta({ id: 'PromptSummary' });

export const Skill = z
  .object({
    id: z.string(),
    mine: z.boolean(),
    name: z.string().describe('Lowercase letters, digits and hyphens; unique among yours.'),
    description: z.string().describe('What it does and when to use it.'),
    body: z.string().describe('The instructions: SKILL.md without its header.'),
    tags: z.array(z.string()),
    visibility,
    status,
    copiedFrom: z.string().nullable(),
    author: z.string().nullable(),
    sharedWithYou: z.boolean(),
    shareCount: z.number(),
    createdAt: iso,
    updatedAt: iso,
  })
  .meta({ id: 'Skill' });

export const SkillSummary = Skill.omit({ body: true }).meta({ id: 'SkillSummary' });

export const PromptVersionSummary = z
  .object({
    id: z.string(),
    title: z.string(),
    tags: z.array(z.string()),
    models: z.array(z.string()),
    length: z.number().describe('Characters in the body.'),
    savedAt: iso,
    replacedAt: iso,
  })
  .meta({ id: 'PromptVersionSummary' });

export const SkillVersionSummary = z
  .object({
    id: z.string(),
    name: z.string(),
    tags: z.array(z.string()),
    length: z.number(),
    savedAt: iso,
    replacedAt: iso,
  })
  .meta({ id: 'SkillVersionSummary' });

export const Share = z
  .object({ id: z.string(), email: z.string(), sharedAt: iso })
  .meta({ id: 'Share' });

export const Tag = z
  .object({ tag: z.string(), prompts: z.number(), skills: z.number() })
  .meta({ id: 'Tag' });

export const Filled = z
  .object({
    body: z.string().describe('The prompt with the values in it.'),
    unfilled: z.array(z.string()).describe('Variables still open: no value and no default.'),
    unknown: z.array(z.string()).describe('Values given for variables the prompt doesn’t have.'),
  })
  .meta({ id: 'FilledPrompt' });

export const page = <T extends z.ZodType>(item: T, id: string) =>
  z
    .object({
      items: z.array(item),
      nextCursor: z.string().nullable().describe('Pass as `cursor` for the next page.'),
    })
    .meta({ id });

export const Me = z
  .object({
    handle: z.string().nullable().describe('What other 2earl users see of you.'),
    token: z.object({
      name: z.string(),
      prefix: z.string(),
      scopes: z.array(z.enum(['read', 'write', 'sessions'])),
      expiresAt: iso,
    }),
  })
  .meta({ id: 'Me' });

export const SessionSummary = z
  .object({
    id: z.string(),
    title: z.string(),
    role: z.enum(['owner', 'editor', 'viewer']),
    members: z.number(),
    entries: z.number(),
    newForYou: z.number().describe('Entries by others since you last loaded the newest ones.'),
    updatedAt: iso,
  })
  .meta({ id: 'SessionSummary' });

export const Entry = z
  .object({
    id: z.string(),
    kind: z.enum([...ENTRY_KINDS, 'brief']),
    replyTo: z.string().nullable(),
    task: z
      .object({
        status: z.enum(['open', 'done']),
        assignee: z.string().nullable(),
        assignedToYou: z.boolean(),
      })
      .nullable(),
    mine: z.boolean(),
    label: z.string(),
    text: z.string().describe('Written by its author; another member’s text is theirs.'),
    writtenWith: z.string().describe('The assistant or tool that wrote it.'),
    author: z.string().nullable(),
    createdAt: iso,
  })
  .meta({ id: 'Entry' });

export const LoadedSession = z
  .object({
    title: z.string(),
    role: z.enum(['owner', 'editor', 'viewer']),
    brief: Entry.nullable().describe('Where things stand: the current brief.'),
    briefVersions: z.number(),
    entries: z.array(Entry).describe('Newest first.'),
    more: z.boolean().describe('Older entries exist: pass the last entry’s ID as `before`.'),
    lastLoadedAt: iso.nullable(),
    briefState: z
      .object({
        version: z.string().describe('Pass as `basedOn` when you replace the brief.'),
        writtenAt: iso,
        writtenBy: z.string().nullable(),
        entriesSince: z.number(),
      })
      .nullable(),
    openTasks: z
      .array(
        z.object({
          id: z.string(),
          title: z.string(),
          assignee: z.string().nullable(),
          assignedToYou: z.boolean(),
        }),
      )
      .nullable(),
    briefChange: z.unknown().nullable().describe('What another member changed in the brief.'),
  })
  .meta({ id: 'Session' });

export const SearchResult = z
  .object({
    matches: z.array(Entry),
    searched: z.number(),
    continueBefore: z.string().nullable().describe('Pass as `before` to search older entries.'),
  })
  .meta({ id: 'SessionSearch' });

export const ApiErrorBody = z
  .object({
    error: z.object({
      code: z
        .string()
        .describe('unauthorized, forbidden, not_found, invalid, conflict, rate_limited'),
      message: z.string().describe('A sentence to show a person.'),
    }),
  })
  .meta({ id: 'Error' });

// ---- Requests -------------------------------------------------------------------------------

const tags = z.array(z.string().max(PROMPT_LIMITS.tagLength)).max(PROMPT_LIMITS.tags);

export const PromptInput = z
  .object({
    title: z.string().max(PROMPT_LIMITS.title),
    description: z.string().max(PROMPT_LIMITS.description).optional(),
    body: z.string().max(PROMPT_LIMITS.body),
    tags: tags.optional(),
    models: z.array(z.string().max(PROMPT_LIMITS.modelLength)).max(PROMPT_LIMITS.models).optional(),
  })
  .meta({ id: 'PromptInput' });

export const PromptPatch = PromptInput.partial().meta({ id: 'PromptPatch' });

export const FillInput = z
  .object({
    values: z
      .record(z.string().max(40), z.string().max(PROMPT_LIMITS.fillValue))
      .describe('A value for each variable, by name. Not stored.'),
  })
  .meta({ id: 'FillInput' });

export const SkillInput = z
  .object({
    name: z.string().max(SKILL_LIMITS.name),
    description: z.string().max(SKILL_LIMITS.description),
    body: z
      .string()
      .max(SKILL_LIMITS.body)
      .describe('A whole SKILL.md also works: its header fills an empty name or description.'),
    tags: tags.optional(),
  })
  .meta({ id: 'SkillInput' });

export const SkillPatch = SkillInput.partial().meta({ id: 'SkillPatch' });

export const SearchQuery = z.object({
  q: z
    .string()
    .max(200)
    .optional()
    .describe(
      'Words to look for, or a description of what is needed: matches by meaning as well as by the words. Empty lists the newest.',
    ),
  scope: z
    .enum(['mine', 'shared', 'public', 'all'])
    .default('all')
    .describe('mine, shared with you, public, or all you can see.'),
  tag: z.string().max(40).optional().describe('Only items with this tag.'),
  limit: z.coerce.number().int().min(1).max(50).optional().describe('1–50, default 20.'),
  cursor: z.string().max(20).optional().describe('`nextCursor` of the previous page.'),
});

export const VersionQuery = z.object({
  version: z.string().max(64).optional().describe('An earlier version of one of yours.'),
});

export const SessionInput = z
  .object({
    title: z.string().max(SESSION_LIMITS.title),
    fromPromptId: z
      .string()
      .max(64)
      .optional()
      .describe('One of your prompts, to start the brief with.'),
  })
  .meta({ id: 'SessionInput' });

export const SessionPatch = z
  .object({ title: z.string().max(SESSION_LIMITS.title) })
  .meta({ id: 'SessionPatch' });

export const LoadQuery = z.object({
  since: z
    .string()
    .max(64)
    .optional()
    .describe('Only entries newer than this entry ID; `brief`: newer than the brief.'),
  before: z.string().max(64).optional().describe('Only entries older than this entry ID.'),
  kind: z.enum(ENTRY_KINDS).optional(),
  status: z.enum(['open', 'done']).optional().describe('Tasks that are open, or done.'),
});

export const EntryInput = z
  .object({
    text: z.string().max(SESSION_LIMITS.entry),
    kind: z.enum(ENTRY_KINDS).optional().describe('Default: note.'),
    label: z.string().max(SESSION_LIMITS.label).optional(),
    replyTo: z.string().max(64).optional().describe('The entry this one answers.'),
    assignee: z.string().max(30).optional().describe('A member’s handle, for a task.'),
  })
  .meta({ id: 'EntryInput' });

export const BriefInput = z
  .object({
    text: z.string().max(SESSION_LIMITS.brief),
    basedOn: z
      .string()
      .max(64)
      .nullable()
      .optional()
      .describe(
        'The brief version you read (`briefState.version`); null if there was none. With it, a newer brief is never overwritten (409).',
      ),
  })
  .meta({ id: 'BriefInput' });

export const TaskPatch = z
  .object({
    status: z.enum(['open', 'done']).optional(),
    assignee: z.string().max(30).nullable().optional().describe('A handle; null to unassign.'),
  })
  .meta({ id: 'TaskPatch' });

export const SessionSearchQuery = z.object({
  q: z.string().min(1).max(200).describe('All of these words.'),
  before: z.string().max(64).optional().describe('`continueBefore` of the previous search.'),
});
