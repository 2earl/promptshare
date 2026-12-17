import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { audit, type AuditEvent } from '../audit';
import { handleOf } from '../profiles';
import { searchDeps } from '../search';
import {
  PromptError,
  copyPrompt,
  deletePrompt,
  fillPrompt,
  getPrompt,
  getPromptVersion,
  listPromptVersions,
  listTags,
  offsetOf,
  restorePromptVersion,
  savePrompt,
  searchPromptPage,
  unpublishPrompt,
  updatePrompt,
} from '../prompts';
import {
  BriefConflict,
  SessionError,
  createSession,
  deleteEntry,
  deleteSession,
  listSessions,
  loadSession,
  renameSession,
  saveToSession,
  searchSession,
  updateBrief,
  updateTask,
} from '../sessions';
import { dismissShare, listShares, unsharePrompt, type ShareKind } from '../shares';
import {
  copySkill,
  deleteSkill,
  getSkill,
  getSkillVersion,
  listSkillVersions,
  ownSkillByName,
  restoreSkillVersion,
  saveSkill,
  searchSkillPage,
  skillMd,
  unpublishSkill,
  updateSkill,
} from '../skills';
import type { AppEnv } from '../web/http';
import * as S from './schemas';
import { apiAllows, verifyToken, type ApiCaller, type ApiScope } from './tokens';

/**
 * The REST API at /api/v1 (docs/DESIGN.md §6b), for people's own scripts and tools. Each call
 * carries a personal API token a signed-in person created on the website; cookies are never
 * read here. It does what the MCP tools do, with the same rules: publishing, sharing with
 * someone new and inviting stay on the website (D7).
 *
 * Every endpoint is one entry of ENDPOINTS: the routes, the OpenAPI document and the docs page
 * are all made from it.
 */

export const API_BASE = '/api/v1';

/** How entries written through the API name what wrote them. */
export const API_CLIENT = 'Prompt Share API';

type ApiEnv = { Bindings: AppEnv['Bindings']; Variables: AppEnv['Variables'] & { api: ApiCaller } };
type ApiContext = Context<ApiEnv>;

export class ApiError extends Error {
  constructor(
    readonly status: 400 | 401 | 403 | 404 | 409 | 429,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const notFound = (what: string) =>
  new ApiError(404, 'not_found', `No ${what} with that ID that you can see.`);

export interface Call<Q, B> {
  c: ApiContext;
  env: AppEnv['Bindings'];
  caller: ApiCaller;
  now: number;
  params: Record<string, string>;
  query: Q;
  body: B;
}

export interface Endpoint {
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  /** OpenAPI style: /prompts/{id}. */
  path: string;
  /** The permission it needs; null: any valid token. */
  scope: ApiScope | null;
  group: 'Account' | 'Prompts' | 'Skills' | 'Tags' | 'Sessions';
  summary: string;
  query?: z.ZodObject;
  body?: z.ZodType;
  /** What it returns: JSON of this shape, a SKILL.md, or nothing (204). */
  response: z.ZodType | 'markdown' | null;
  status?: 200 | 201;
  handle: (call: Call<never, never>) => Promise<unknown>;
}

function endpoint<
  Q extends z.ZodObject | undefined = undefined,
  B extends z.ZodType | undefined = undefined,
>(
  e: Omit<Endpoint, 'handle' | 'query' | 'body'> & {
    query?: Q;
    body?: B;
    handle: (
      call: Call<
        Q extends z.ZodObject ? z.output<Q> : undefined,
        B extends z.ZodType ? z.output<B> : undefined
      >,
    ) => Promise<unknown>;
  },
): Endpoint {
  return e as unknown as Endpoint;
}

const log = (
  call: { env: AppEnv['Bindings']; now: number; caller: ApiCaller },
  event: AuditEvent,
  detail: Record<string, unknown>,
) =>
  audit(call.env.DB, call.now, event, {
    actorUserId: call.caller.uid,
    clientId: `api:${call.caller.prefix}`,
    detail,
  });

const sharesOf = async (
  call: { env: AppEnv['Bindings']; caller: ApiCaller },
  kind: ShareKind,
  id: string,
) =>
  (await listShares(call.env.DB, call.caller.uid, id, kind)).map((share) => ({
    id: share.id,
    email: share.email,
    sharedAt: new Date(share.createdAt * 1000).toISOString(),
  }));

/** One of the caller's own prompts or skills, or a 404. */
async function own(
  call: { env: AppEnv['Bindings']; caller: ApiCaller },
  kind: ShareKind,
  id: string,
) {
  const item =
    kind === 'prompt'
      ? await getPrompt(call.env.DB, call.caller.uid, id)
      : await getSkill(call.env.DB, call.caller.uid, id);
  if (!item?.mine) throw new ApiError(404, 'not_found', `No ${kind} of yours with that ID.`);
  return item;
}

/** A skill by its ID, or by the name of one of the caller's own skills. */
async function skillByIdOrName(
  call: { env: AppEnv['Bindings']; caller: ApiCaller },
  idOrName: string,
) {
  return (
    (await getSkill(call.env.DB, call.caller.uid, idOrName)) ??
    (await ownSkillByName(call.env.DB, call.caller.uid, idOrName))
  );
}

const sessionClient = (call: { caller: ApiCaller }) => ({
  uid: call.caller.uid,
  clientId: API_CLIENT,
});

export const ENDPOINTS: readonly Endpoint[] = [
  // ---- Account ----
  endpoint({
    method: 'GET',
    path: '/me',
    scope: null,
    group: 'Account',
    summary: 'Who the token acts as, and what it may do',
    response: S.Me,
    handle: async ({ env, caller }) => {
      const row = await env.DB.prepare('SELECT name, expires_at FROM api_tokens WHERE id = ?')
        .bind(caller.tokenId)
        .first<{ name: string; expires_at: number }>();
      return {
        handle: await handleOf(env.DB, caller.uid),
        token: {
          name: row?.name ?? '',
          prefix: caller.prefix,
          scopes: [...caller.scopes],
          expiresAt: new Date((row?.expires_at ?? 0) * 1000).toISOString(),
        },
      };
    },
  }),

  // ---- Prompts ----
  endpoint({
    method: 'GET',
    path: '/prompts',
    scope: 'read',
    group: 'Prompts',
    summary: 'Search prompts: yours, shared with you, and public ones',
    query: S.SearchQuery,
    response: S.page(S.PromptSummary, 'PromptPage'),
    handle: ({ env, caller, query }) =>
      searchPromptPage(
        env.DB,
        caller.uid,
        {
          query: query.q,
          scope: query.scope,
          tag: query.tag,
          limit: query.limit,
          offset: offsetOf(query.cursor),
        },
        searchDeps(env),
      ),
  }),
  endpoint({
    method: 'POST',
    path: '/prompts',
    scope: 'write',
    group: 'Prompts',
    summary: 'Save a new private prompt',
    body: S.PromptInput,
    response: S.Prompt,
    status: 201,
    handle: async (call) => {
      const prompt = await savePrompt(call.env.DB, call.caller.uid, call.now, call.body);
      await log(call, 'prompt.created', { prompt: prompt.id });
      return prompt;
    },
  }),
  endpoint({
    method: 'GET',
    path: '/prompts/{id}',
    scope: 'read',
    group: 'Prompts',
    summary: 'One prompt with its text; with `version`, an earlier version of yours',
    query: S.VersionQuery,
    response: S.Prompt,
    handle: async ({ env, caller, params, query }) => {
      const prompt = await getPrompt(env.DB, caller.uid, params.id ?? '');
      if (!prompt) throw notFound('prompt');
      if (!query.version) return prompt;
      const old = prompt.mine
        ? await getPromptVersion(env.DB, caller.uid, prompt.id, query.version)
        : null;
      if (!old) throw notFound('earlier version of a prompt of yours');
      return { ...prompt, ...old, id: prompt.id };
    },
  }),
  endpoint({
    method: 'POST',
    path: '/prompts/{id}/fill',
    scope: 'read',
    group: 'Prompts',
    summary: 'The prompt with values for its variables; nothing is stored',
    body: S.FillInput,
    response: S.Filled,
    handle: async ({ env, caller, params, body }) => {
      const prompt = await getPrompt(env.DB, caller.uid, params.id ?? '');
      if (!prompt) throw notFound('prompt');
      return fillPrompt(prompt.body, body.values);
    },
  }),
  endpoint({
    method: 'PATCH',
    path: '/prompts/{id}',
    scope: 'write',
    group: 'Prompts',
    summary: 'Change fields of your prompt; what it replaces is kept as a version',
    body: S.PromptPatch,
    response: S.Prompt,
    handle: async (call) => {
      const prompt = await updatePrompt(
        call.env.DB,
        call.caller.uid,
        call.now,
        call.params.id ?? '',
        call.body,
      );
      if (!prompt) throw notFound('prompt of yours');
      await log(call, 'prompt.updated', { prompt: prompt.id });
      return prompt;
    },
  }),
  endpoint({
    method: 'DELETE',
    path: '/prompts/{id}',
    scope: 'write',
    group: 'Prompts',
    summary: 'Delete your prompt; copies others made stay theirs',
    response: null,
    handle: async (call) => {
      if (!(await deletePrompt(call.env.DB, call.caller.uid, call.params.id ?? '')))
        throw notFound('prompt of yours');
      await log(call, 'prompt.deleted', { prompt: call.params.id });
    },
  }),
  endpoint({
    method: 'GET',
    path: '/prompts/{id}/versions',
    scope: 'read',
    group: 'Prompts',
    summary: 'Earlier versions of your prompt, newest first',
    response: z.array(S.PromptVersionSummary),
    handle: async ({ env, caller, params }) => {
      const versions = await listPromptVersions(env.DB, caller.uid, params.id ?? '');
      if (!versions) throw notFound('prompt of yours');
      return versions;
    },
  }),
  endpoint({
    method: 'POST',
    path: '/prompts/{id}/versions/{versionId}/restore',
    scope: 'write',
    group: 'Prompts',
    summary: 'Make an earlier version current; what it replaces is kept',
    response: S.Prompt,
    handle: async (call) => {
      const prompt = await restorePromptVersion(
        call.env.DB,
        call.caller.uid,
        call.now,
        call.params.id ?? '',
        call.params.versionId ?? '',
      );
      if (!prompt) throw notFound('earlier version of a prompt of yours');
      await log(call, 'prompt.restored', { prompt: prompt.id, version: call.params.versionId });
      return prompt;
    },
  }),
  endpoint({
    method: 'POST',
    path: '/prompts/{id}/copy',
    scope: 'write',
    group: 'Prompts',
    summary: 'Copy a public or shared prompt into yours, as a private prompt',
    response: S.Prompt,
    status: 201,
    handle: async (call) => {
      const copy = await copyPrompt(call.env.DB, call.caller.uid, call.now, call.params.id ?? '');
      if (!copy) throw notFound('prompt');
      await log(call, 'prompt.copied', { prompt: copy.id, from: call.params.id });
      return copy;
    },
  }),
  endpoint({
    method: 'POST',
    path: '/prompts/{id}/unpublish',
    scope: 'write',
    group: 'Prompts',
    summary: 'Make your public prompt private, at once',
    response: S.Prompt,
    handle: async (call) => {
      const id = call.params.id ?? '';
      if (!(await unpublishPrompt(call.env.DB, call.caller.uid, call.now, id)))
        throw notFound('prompt of yours');
      await log(call, 'prompt.unpublished', { prompt: id });
      return getPrompt(call.env.DB, call.caller.uid, id);
    },
  }),
  endpoint({
    method: 'GET',
    path: '/prompts/{id}/shares',
    scope: 'read',
    group: 'Prompts',
    summary: 'Who your private prompt is shared with',
    response: z.array(S.Share),
    handle: async (call) => {
      await own(call, 'prompt', call.params.id ?? '');
      return sharesOf(call, 'prompt', call.params.id ?? '');
    },
  }),
  endpoint({
    method: 'DELETE',
    path: '/prompts/{id}/shares/{shareId}',
    scope: 'write',
    group: 'Prompts',
    summary: 'Stop sharing your prompt with one person',
    response: null,
    handle: async (call) => {
      if (
        !(await unsharePrompt(
          call.env.DB,
          call.caller.uid,
          call.now,
          call.params.id ?? '',
          call.params.shareId ?? '',
          'prompt',
        ))
      )
        throw notFound('share of a prompt of yours');
    },
  }),
  endpoint({
    method: 'DELETE',
    path: '/prompts/{id}/shared-with-me',
    scope: 'write',
    group: 'Prompts',
    summary: 'Remove a prompt someone shared with you from your list',
    response: null,
    handle: async ({ env, caller, params }) => {
      if (!(await dismissShare(env.DB, caller.uid, params.id ?? '', 'prompt')))
        throw notFound('prompt shared with you');
    },
  }),

  // ---- Skills ----
  endpoint({
    method: 'GET',
    path: '/skills',
    scope: 'read',
    group: 'Skills',
    summary: 'Search skills: yours, shared with you, and public ones',
    query: S.SearchQuery,
    response: S.page(S.SkillSummary, 'SkillPage'),
    handle: ({ env, caller, query }) =>
      searchSkillPage(
        env.DB,
        caller.uid,
        {
          query: query.q,
          scope: query.scope,
          tag: query.tag,
          limit: query.limit,
          offset: offsetOf(query.cursor),
        },
        searchDeps(env),
      ),
  }),
  endpoint({
    method: 'POST',
    path: '/skills',
    scope: 'write',
    group: 'Skills',
    summary: 'Save a new private skill',
    body: S.SkillInput,
    response: S.Skill,
    status: 201,
    handle: async (call) => {
      const skill = await saveSkill(call.env.DB, call.caller.uid, call.now, call.body);
      await log(call, 'skill.created', { skill: skill.id });
      return skill;
    },
  }),
  endpoint({
    method: 'GET',
    path: '/skills/{id}',
    scope: 'read',
    group: 'Skills',
    summary: 'One skill, by ID or by the name of one of yours; `version` for an earlier one',
    query: S.VersionQuery,
    response: S.Skill,
    handle: async (call) => {
      const skill = await skillByIdOrName(call, call.params.id ?? '');
      if (!skill) throw notFound('skill');
      if (!call.query.version) return skill;
      const old = skill.mine
        ? await getSkillVersion(call.env.DB, call.caller.uid, skill.id, call.query.version)
        : null;
      if (!old) throw notFound('earlier version of a skill of yours');
      return { ...skill, ...old, id: skill.id };
    },
  }),
  endpoint({
    method: 'GET',
    path: '/skills/{id}/SKILL.md',
    scope: 'read',
    group: 'Skills',
    summary: 'The skill as its SKILL.md file, to install',
    response: 'markdown',
    handle: async (call) => {
      const skill = await skillByIdOrName(call, call.params.id ?? '');
      if (!skill) throw notFound('skill');
      return skillMd(skill);
    },
  }),
  endpoint({
    method: 'PATCH',
    path: '/skills/{id}',
    scope: 'write',
    group: 'Skills',
    summary: 'Change fields of your skill; what it replaces is kept as a version',
    body: S.SkillPatch,
    response: S.Skill,
    handle: async (call) => {
      const skill = await updateSkill(
        call.env.DB,
        call.caller.uid,
        call.now,
        call.params.id ?? '',
        call.body,
      );
      if (!skill) throw notFound('skill of yours');
      await log(call, 'skill.updated', { skill: skill.id });
      return skill;
    },
  }),
  endpoint({
    method: 'DELETE',
    path: '/skills/{id}',
    scope: 'write',
    group: 'Skills',
    summary: 'Delete your skill; copies others made stay theirs',
    response: null,
    handle: async (call) => {
      if (!(await deleteSkill(call.env.DB, call.caller.uid, call.params.id ?? '')))
        throw notFound('skill of yours');
      await log(call, 'skill.deleted', { skill: call.params.id });
    },
  }),
  endpoint({
    method: 'GET',
    path: '/skills/{id}/versions',
    scope: 'read',
    group: 'Skills',
    summary: 'Earlier versions of your skill, newest first',
    response: z.array(S.SkillVersionSummary),
    handle: async ({ env, caller, params }) => {
      const versions = await listSkillVersions(env.DB, caller.uid, params.id ?? '');
      if (!versions) throw notFound('skill of yours');
      return versions;
    },
  }),
  endpoint({
    method: 'POST',
    path: '/skills/{id}/versions/{versionId}/restore',
    scope: 'write',
    group: 'Skills',
    summary: 'Make an earlier version of your skill current',
    response: S.Skill,
    handle: async (call) => {
      const skill = await restoreSkillVersion(
        call.env.DB,
        call.caller.uid,
        call.now,
        call.params.id ?? '',
        call.params.versionId ?? '',
      );
      if (!skill) throw notFound('earlier version of a skill of yours');
      await log(call, 'skill.restored', { skill: skill.id, version: call.params.versionId });
      return skill;
    },
  }),
  endpoint({
    method: 'POST',
    path: '/skills/{id}/copy',
    scope: 'write',
    group: 'Skills',
    summary: 'Copy a public or shared skill into yours, under a free name',
    response: S.Skill,
    status: 201,
    handle: async (call) => {
      const copy = await copySkill(call.env.DB, call.caller.uid, call.now, call.params.id ?? '');
      if (!copy) throw notFound('skill');
      await log(call, 'skill.copied', { skill: copy.id, from: call.params.id });
      return copy;
    },
  }),
  endpoint({
    method: 'POST',
    path: '/skills/{id}/unpublish',
    scope: 'write',
    group: 'Skills',
    summary: 'Make your public skill private, at once',
    response: S.Skill,
    handle: async (call) => {
      const id = call.params.id ?? '';
      if (!(await unpublishSkill(call.env.DB, call.caller.uid, call.now, id)))
        throw notFound('skill of yours');
      await log(call, 'skill.unpublished', { skill: id });
      return getSkill(call.env.DB, call.caller.uid, id);
    },
  }),
  endpoint({
    method: 'GET',
    path: '/skills/{id}/shares',
    scope: 'read',
    group: 'Skills',
    summary: 'Who your private skill is shared with',
    response: z.array(S.Share),
    handle: async (call) => {
      await own(call, 'skill', call.params.id ?? '');
      return sharesOf(call, 'skill', call.params.id ?? '');
    },
  }),
  endpoint({
    method: 'DELETE',
    path: '/skills/{id}/shares/{shareId}',
    scope: 'write',
    group: 'Skills',
    summary: 'Stop sharing your skill with one person',
    response: null,
    handle: async (call) => {
      if (
        !(await unsharePrompt(
          call.env.DB,
          call.caller.uid,
          call.now,
          call.params.id ?? '',
          call.params.shareId ?? '',
          'skill',
        ))
      )
        throw notFound('share of a skill of yours');
    },
  }),
  endpoint({
    method: 'DELETE',
    path: '/skills/{id}/shared-with-me',
    scope: 'write',
    group: 'Skills',
    summary: 'Remove a skill someone shared with you from your list',
    response: null,
    handle: async ({ env, caller, params }) => {
      if (!(await dismissShare(env.DB, caller.uid, params.id ?? '', 'skill')))
        throw notFound('skill shared with you');
    },
  }),

  // ---- Tags ----
  endpoint({
    method: 'GET',
    path: '/tags',
    scope: 'read',
    group: 'Tags',
    summary: 'The tags on your prompts and skills, most used first',
    response: z.array(S.Tag),
    handle: ({ env, caller }) => listTags(env.DB, caller.uid),
  }),

  // ---- Sessions ----
  endpoint({
    method: 'GET',
    path: '/sessions',
    scope: 'sessions',
    group: 'Sessions',
    summary: 'The shared sessions you own or belong to',
    response: z.array(S.SessionSummary),
    handle: ({ env, caller }) => listSessions(env.DB, caller.uid),
  }),
  endpoint({
    method: 'POST',
    path: '/sessions',
    scope: 'sessions',
    group: 'Sessions',
    summary: 'Create a shared session; only you can read it until you invite people',
    body: S.SessionInput,
    response: S.SessionSummary,
    status: 201,
    handle: async (call) => {
      const prompt = call.body.fromPromptId
        ? await getPrompt(call.env.DB, call.caller.uid, call.body.fromPromptId)
        : null;
      if (call.body.fromPromptId && !prompt?.mine)
        throw new ApiError(
          400,
          'invalid',
          'No prompt of yours with that ID. Copy someone else’s prompt first.',
        );
      const session = await createSession(call.env.DB, call.caller.uid, call.now, call.body.title);
      await log(call, 'session.created', { session: session.id });
      if (prompt)
        await updateBrief(
          call.env.DB,
          call.env.STATE_ENCRYPTION_KEY,
          sessionClient(call),
          call.now,
          session.id,
          prompt.body,
        );
      return session;
    },
  }),
  endpoint({
    method: 'GET',
    path: '/sessions/{id}',
    scope: 'sessions',
    group: 'Sessions',
    summary: 'A session’s brief and entries, newest first',
    query: S.LoadQuery,
    response: S.LoadedSession,
    handle: async ({ env, caller, now, params, query }) => {
      const session = await loadSession(
        env.DB,
        env.STATE_ENCRYPTION_KEY,
        caller.uid,
        params.id ?? '',
        {
          ...query,
          markReadAt: query.before ? undefined : now,
        },
      );
      if (!session) throw notFound('session');
      return session;
    },
  }),
  endpoint({
    method: 'PATCH',
    path: '/sessions/{id}',
    scope: 'sessions',
    group: 'Sessions',
    summary: 'Rename a session you own',
    body: S.SessionPatch,
    response: null,
    handle: async ({ env, caller, now, params, body }) => {
      if (!(await renameSession(env.DB, caller.uid, now, params.id ?? '', body.title)))
        throw notFound('session you own');
    },
  }),
  endpoint({
    method: 'DELETE',
    path: '/sessions/{id}',
    scope: 'sessions',
    group: 'Sessions',
    summary: 'Delete a session you own, for every member',
    response: null,
    handle: async ({ env, caller, params }) => {
      if (!(await deleteSession(env.DB, caller.uid, params.id ?? '')))
        throw notFound('session you own');
    },
  }),
  endpoint({
    method: 'POST',
    path: '/sessions/{id}/entries',
    scope: 'sessions',
    group: 'Sessions',
    summary: 'Add a note, decision, question, task, summary or artifact',
    body: S.EntryInput,
    response: S.Entry,
    status: 201,
    handle: async (call) => {
      const entry = await saveToSession(
        call.env.DB,
        call.env.STATE_ENCRYPTION_KEY,
        sessionClient(call),
        call.now,
        call.params.id ?? '',
        call.body.text,
        call.body.label ?? '',
        { kind: call.body.kind, replyTo: call.body.replyTo, assignee: call.body.assignee },
      );
      if (!entry) throw notFound('session');
      await log(call, 'session.entry_added', { session: call.params.id, kind: entry.kind });
      return entry;
    },
  }),
  endpoint({
    method: 'DELETE',
    path: '/sessions/{id}/entries/{entryId}',
    scope: 'sessions',
    group: 'Sessions',
    summary: 'Delete an entry you wrote (the owner: any entry)',
    response: null,
    handle: async ({ env, caller, params }) => {
      if (!(await deleteEntry(env.DB, caller.uid, params.id ?? '', params.entryId ?? '')))
        throw notFound('entry you can delete');
    },
  }),
  endpoint({
    method: 'PUT',
    path: '/sessions/{id}/brief',
    scope: 'sessions',
    group: 'Sessions',
    summary: 'Replace the brief; earlier versions stay. With `basedOn`, never over a newer one',
    body: S.BriefInput,
    response: S.Entry,
    handle: async (call) => {
      const brief = await updateBrief(
        call.env.DB,
        call.env.STATE_ENCRYPTION_KEY,
        sessionClient(call),
        call.now,
        call.params.id ?? '',
        call.body.text,
        call.body.basedOn === undefined ? undefined : (call.body.basedOn ?? null),
      );
      if (!brief) throw notFound('session');
      await log(call, 'session.brief_updated', { session: call.params.id });
      return brief;
    },
  }),
  endpoint({
    method: 'PATCH',
    path: '/sessions/{id}/entries/{entryId}/task',
    scope: 'sessions',
    group: 'Sessions',
    summary: 'Mark a task open or done, or assign it to a member',
    body: S.TaskPatch,
    response: null,
    handle: async ({ env, caller, now, params, body }) => {
      if (!(await updateTask(env.DB, caller.uid, now, params.id ?? '', params.entryId ?? '', body)))
        throw notFound('task');
    },
  }),
  endpoint({
    method: 'GET',
    path: '/sessions/{id}/search',
    scope: 'sessions',
    group: 'Sessions',
    summary: 'Entries holding all the given words, in one session',
    query: S.SessionSearchQuery,
    response: S.SearchResult,
    handle: async ({ env, caller, params, query }) => {
      const result = await searchSession(
        env.DB,
        env.STATE_ENCRYPTION_KEY,
        caller.uid,
        params.id ?? '',
        query.q,
        query.before,
      );
      if (!result) throw notFound('session');
      return result;
    },
  }),
];

/** CORS for the API: any origin may call it with a token; no cookies are ever used. */
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
};

function problem(c: ApiContext, error: ApiError) {
  return c.json({ error: { code: error.code, message: error.message } }, error.status, {
    ...CORS,
    ...(error.status === 401 ? { 'WWW-Authenticate': 'Bearer realm="promptshare"' } : {}),
  });
}

/** The first problem zod found, as a sentence. */
function invalid(error: z.ZodError): ApiError {
  const issue = error.issues[0];
  const where = issue?.path.length ? `${issue.path.join('.')}: ` : '';
  return new ApiError(400, 'invalid', `${where}${issue?.message ?? 'Invalid request.'}`);
}

export function createApi(): Hono<ApiEnv> {
  const api = new Hono<ApiEnv>();

  api.options('*', (c) => c.body(null, 204, CORS));

  // Bearer token only: a cookie never authorises an API call, so other sites can't use it.
  api.use('*', async (c: ApiContext, next) => {
    const header = c.req.header('Authorization') ?? '';
    const token = /^Bearer\s+(\S+)$/i.exec(header)?.[1];
    if (!token)
      return problem(
        c,
        new ApiError(401, 'unauthorized', 'Send your API token: Authorization: Bearer ps_…'),
      );
    const caller = await verifyToken(c.env, c.get('now'), token);
    if (!caller)
      return problem(
        c,
        new ApiError(401, 'unauthorized', 'This token is unknown, expired or revoked.'),
      );
    const { success } = await c.env.API_RATE_LIMITER.limit({ key: caller.tokenId });
    if (!success)
      return problem(
        c,
        new ApiError(429, 'rate_limited', 'Too many requests. Wait a minute and try again.'),
      );
    c.set('api', caller);
    await next();
  });

  for (const e of ENDPOINTS) {
    const route = e.path.replace(/\{(\w+)\}/g, ':$1');
    api.on(e.method, route, async (c) => {
      const caller = c.get('api');
      try {
        if (e.scope && !apiAllows(caller, e.scope)) {
          throw new ApiError(
            403,
            'forbidden',
            `This token hasn’t been allowed to do this (${e.scope}).`,
          );
        }
        const query = e.query ? e.query.safeParse(c.req.query()) : null;
        if (query && !query.success) throw invalid(query.error);
        let body: unknown;
        if (e.body) {
          let raw: unknown;
          try {
            raw = await c.req.json();
          } catch {
            throw new ApiError(
              400,
              'invalid',
              'Send a JSON body (Content-Type: application/json).',
            );
          }
          const parsed = e.body.safeParse(raw);
          if (!parsed.success) throw invalid(parsed.error);
          body = parsed.data;
        }
        const result = await e.handle({
          c,
          env: c.env,
          caller,
          now: c.get('now'),
          params: c.req.param(),
          query: (query?.data ?? {}) as never,
          body: body as never,
        });
        if (e.response === null) return c.body(null, 204, CORS);
        if (e.response === 'markdown')
          return c.body(result as string, 200, {
            ...CORS,
            'Content-Type': 'text/markdown; charset=utf-8',
          });
        return c.json(result, e.status ?? 200, CORS);
      } catch (error) {
        if (error instanceof ApiError) return problem(c, error);
        if (error instanceof BriefConflict)
          return problem(c, new ApiError(409, 'conflict', error.message));
        if (error instanceof PromptError || error instanceof SessionError)
          return problem(c, new ApiError(400, 'invalid', error.message));
        throw error;
      }
    });
  }

  api.all('*', (c) =>
    problem(c, new ApiError(404, 'not_found', 'No such endpoint. See /api/v1/openapi.json.')),
  );
  return api;
}
