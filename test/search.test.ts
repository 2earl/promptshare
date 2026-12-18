import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { deleteUserData } from '../src/account';
import { savePrompt, searchPromptPage, searchWebPrompts, updatePrompt } from '../src/prompts';
import {
  SEARCH,
  documentText,
  fuse,
  indexQueued,
  lastSearchStatus,
  noteSearch,
  ownerTag,
  type SearchDeps,
} from '../src/search';
import { saveSkill, searchSkillPage } from '../src/skills';
import { count, publicPrompt, resetDatabase } from './helpers';

/** Search by meaning (docs/DESIGN.md §4.6), with stand-ins for Workers AI and Vectorize. */

/**
 * A toy embedding: words of one topic share a dimension, so "cover letter" and "job application"
 * mean the same thing, as a real model would say.
 */
const TOPICS: string[][] = [
  ['cover', 'letter', 'job', 'application', 'ön', 'yazı', 'başvuru'],
  ['bug', 'debug', 'error', 'stack', 'trace', 'crash'],
  ['recipe', 'cooking', 'dinner', 'meal'],
];

function toyVector(text: string): number[] {
  const v = new Array<number>(SEARCH.dimensions).fill(0);
  for (const word of text.toLowerCase().match(/[\p{L}]+/gu) ?? []) {
    const topic = TOPICS.findIndex((t) => t.includes(word));
    if (topic >= 0) v[topic] = (v[topic] ?? 0) + 1;
    else v[100 + (word.length % 900)] = (v[100 + (word.length % 900)] ?? 0) + 0.05;
  }
  const norm = Math.hypot(...v) || 1;
  return v.map((x) => x / norm);
}

interface Stored {
  id: string;
  values: number[];
  metadata: Record<string, unknown>;
}

function standIns(options: { failAi?: boolean } = {}) {
  const store = new Map<string, Stored>();
  const calls = { embed: 0, queries: [] as Record<string, unknown>[] };
  const deps: SearchDeps = {
    ownerKey: 'test-key',
    ai: {
      run(_model, input) {
        calls.embed++;
        if (options.failAi) return Promise.reject(new Error('Workers AI is down'));
        return Promise.resolve({ data: input.text.map(toyVector) });
      },
    },
    index: {
      upsert(vectors) {
        for (const v of vectors) {
          store.set(v.id, {
            id: v.id,
            values: Array.from(v.values),
            metadata: { ...v.metadata },
          });
        }
        return Promise.resolve({ mutationId: 'm' });
      },
      describe() {
        return Promise.resolve({
          vectorCount: store.size,
          dimensions: SEARCH.dimensions,
          processedUpToDatetime: 0,
          processedUpToMutation: 0,
        });
      },
      deleteByIds(ids) {
        for (const id of ids) store.delete(id);
        return Promise.resolve({ mutationId: 'm' });
      },
      query(vector, opts) {
        const filter = (opts?.filter ?? {}) as Record<string, unknown>;
        calls.queries.push(filter);
        const values = Array.from(vector);
        const matches = [...store.values()]
          .filter((s) => Object.entries(filter).every(([k, want]) => s.metadata[k] === want))
          .map((s) => ({
            id: s.id,
            score: s.values.reduce((sum, x, i) => sum + x * (values[i] ?? 0), 0),
          }))
          .sort((a, b) => b.score - a.score)
          .slice(0, opts?.topK ?? 5);
        return Promise.resolve({ count: matches.length, matches });
      },
    },
  };
  return { deps, store, calls };
}

beforeEach(resetDatabase);

describe('keeping the index current', () => {
  it('queues every saved, changed and deleted item in the database', async () => {
    const prompt = await savePrompt(env.DB, 'user-1', 10, { title: 'A', body: 'b' });
    const skill = await saveSkill(env.DB, 'user-1', 10, {
      name: 'notes',
      description: 'Writes notes',
      body: 'Do it.',
    });
    expect(await count('search_queue')).toBe(2);
    await env.DB.exec('DELETE FROM search_queue');
    await updatePrompt(env.DB, 'user-1', 11, prompt.id, { title: 'B' });
    await env.DB.prepare("UPDATE skills SET status = 'restricted' WHERE id = ?")
      .bind(skill.id)
      .run();
    expect(await count('search_queue', "kind = 'prompt' AND item_id = ?", prompt.id)).toBe(1);
    expect(await count('search_queue', "kind = 'skill' AND item_id = ?", skill.id)).toBe(1);
    await env.DB.exec('DELETE FROM search_queue');
    await deleteUserData(env.DB, 'user-1', 12);
    expect(await count('search_queue')).toBe(2);
  });

  it('stores one vector per item, without text or the owner’s ID, and removes deleted ones', async () => {
    const { deps, store } = standIns();
    const mine = await savePrompt(env.DB, 'user-1', 10, {
      title: 'Job application letter',
      body: 'Write a cover letter for {{role}}.',
      tags: ['work'],
    });
    const open = await publicPrompt('user-2', 'Debug a crash', 'Read the stack trace.');
    expect(await indexQueued(env.DB, deps, 100)).toBe(2);
    expect(await count('search_queue')).toBe(0);
    const stored = store.get(`prompt:${mine.id}`);
    expect(stored?.values).toHaveLength(SEARCH.dimensions);
    expect(stored?.metadata).toEqual({
      kind: 'prompt',
      owner: await ownerTag('test-key', 'user-1'),
      public: false,
      web: false,
    });
    expect(JSON.stringify(stored)).not.toContain('user-1');
    expect(store.get(`prompt:${open}`)?.metadata).toMatchObject({ public: true, web: false });

    await env.DB.prepare('DELETE FROM prompts WHERE id = ?').bind(open).run();
    await indexQueued(env.DB, deps, 101);
    expect(store.has(`prompt:${open}`)).toBe(false);
    expect(store.has(`prompt:${mine.id}`)).toBe(true);
  });

  it('keeps items queued when Workers AI fails, and tries again later', async () => {
    const failing = standIns({ failAi: true });
    await savePrompt(env.DB, 'user-1', 10, { title: 'A', body: 'b' });
    expect(await indexQueued(env.DB, failing.deps, 100)).toBe(0);
    expect(await count('search_queue', 'attempts = 1 AND next_at = ?', 100 + 60)).toBe(1);
    // Not before its time, then done.
    const working = standIns();
    expect(await indexQueued(env.DB, working.deps, 120)).toBe(0);
    expect(await indexQueued(env.DB, working.deps, 160)).toBe(1);
    expect(working.store.size).toBe(1);
  });

  it('makes the text from the title, description, tags and body', () => {
    expect(documentText({ title: 'T', description: 'D', tags: '["a","b"]', body: 'B' })).toBe(
      'T\n\nD\n\na, b\n\nB',
    );
    expect(
      documentText({ title: 'T', description: '', tags: '[]', body: 'x'.repeat(9000) }),
    ).toHaveLength(SEARCH.textChars);
  });
});

describe('searching by meaning and by words', () => {
  async function library() {
    const { deps, store, calls } = standIns();
    const letter = await savePrompt(env.DB, 'user-1', 10, {
      title: 'Job application letter',
      body: 'Write a cover letter.',
    });
    const debug = await savePrompt(env.DB, 'user-1', 11, {
      title: 'Find the bug',
      body: 'Read the stack trace.',
    });
    const others = await savePrompt(env.DB, 'user-2', 12, {
      title: 'Their private cover letter',
      body: 'Job application.',
    });
    const published = await publicPrompt('user-2', 'Application letter helper', 'cover letter');
    await env.DB.prepare("UPDATE prompts SET audience = 'web' WHERE id = ?").bind(published).run();
    await indexQueued(env.DB, deps, 100);
    return { deps, store, calls, letter, debug, others, published };
  }

  it('finds prompts that mean the same without sharing a word', async () => {
    const { deps, letter } = await library();
    const page = await searchPromptPage(
      env.DB,
      'user-1',
      { query: 'help me with a başvuru', scope: 'mine' },
      deps,
    );
    expect(page.items.map((p) => p.id)).toEqual([letter.id]);
    // Words alone find nothing.
    const words = await searchPromptPage(env.DB, 'user-1', {
      query: 'help me with a başvuru',
      scope: 'mine',
    });
    expect(words.items).toEqual([]);
  });

  it('never shows what the caller can’t see, whatever the index proposes', async () => {
    const { deps, calls, letter, others, published } = await library();
    const page = await searchPromptPage(
      env.DB,
      'user-1',
      { query: 'cover letter', scope: 'all' },
      deps,
    );
    const ids = page.items.map((p) => p.id);
    expect(ids).toContain(letter.id);
    expect(ids).toContain(published);
    expect(ids).not.toContain(others);
    // The caller's own, the public ones, and the rest for what is shared with them.
    expect(calls.queries).toEqual([
      { kind: 'prompt', owner: await ownerTag('test-key', 'user-1') },
      { kind: 'prompt', public: true },
      { kind: 'prompt' },
    ]);
  });

  it('ranks items found both ways first, and ignores what means something else', async () => {
    const { deps, letter, debug } = await library();
    const page = await searchPromptPage(
      env.DB,
      'user-1',
      { query: 'application', scope: 'mine' },
      deps,
    );
    expect(page.items[0]?.id).toBe(letter.id);
    expect(page.items.map((p) => p.id)).not.toContain(debug.id);
  });

  it('searches the web’s public prompts for someone not signed in', async () => {
    const { deps, published } = await library();
    const found = await searchWebPrompts(env.DB, 'job application', deps);
    expect(found.map((p) => p.id)).toEqual([published]);
  });

  it('finds words alone when Workers AI fails', async () => {
    const { letter } = await library();
    const failing = standIns({ failAi: true });
    const page = await searchPromptPage(
      env.DB,
      'user-1',
      { query: 'application', scope: 'mine' },
      failing.deps,
    );
    expect(page.items.map((p) => p.id)).toEqual([letter.id]);
  });

  it('searches skills the same way', async () => {
    const { deps } = standIns();
    const skill = await saveSkill(env.DB, 'user-1', 10, {
      name: 'crash-report',
      description: 'Turns a stack trace into a bug report',
      body: 'Read it.',
    });
    await indexQueued(env.DB, deps, 100);
    const page = await searchSkillPage(
      env.DB,
      'user-1',
      { query: 'debug error', scope: 'mine' },
      deps,
    );
    expect(page.items.map((k) => k.id)).toEqual([skill.id]);
  });

  it('merges rankings, items high in both first', () => {
    expect(
      fuse([
        ['a', 'b', 'c'],
        ['c', 'a'],
      ]),
    ).toEqual(['a', 'c', 'b']);
    expect(fuse([['a'], []], 0)).toEqual([]);
  });
});

describe('noting how search by meaning goes', () => {
  it('notes failures always, successes at most hourly, numbers only', async () => {
    const { deps } = standIns();
    await noteSearch(env.DB, deps, { ok: true, matches: 3, top: 0.61234 });
    expect(await lastSearchStatus(env.DB)).toMatchObject({
      ok: true,
      matches: 3,
      top: 0.612,
      vectors: 0,
    });
    // A second success within the hour changes nothing.
    await noteSearch(env.DB, deps, { ok: true, matches: 9, top: 0.9 });
    expect(await lastSearchStatus(env.DB)).toMatchObject({ matches: 3 });
    await noteSearch(env.DB, deps, { ok: false, error: new Error('VECTOR_QUERY_ERROR') });
    expect(await lastSearchStatus(env.DB)).toMatchObject({
      ok: false,
      error: 'Error: VECTOR_QUERY_ERROR',
    });
    // After a failure, the next success is noted at once.
    await noteSearch(env.DB, deps, { ok: true, matches: 1, top: 0.5 });
    expect(await lastSearchStatus(env.DB)).toMatchObject({ ok: true, matches: 1 });
  });

  it('notes the outcome of a real search, and a failure that fell back to words', async () => {
    const { deps } = standIns();
    await savePrompt(env.DB, 'user-1', 10, { title: 'Job application letter', body: 'cover' });
    await indexQueued(env.DB, deps, 100);
    await searchPromptPage(env.DB, 'user-1', { query: 'cover letter', scope: 'mine' }, deps);
    expect(await lastSearchStatus(env.DB)).toMatchObject({ ok: true, matches: 1, vectors: 1 });
    const failing = standIns({ failAi: true });
    await searchPromptPage(
      env.DB,
      'user-1',
      { query: 'cover letter', scope: 'mine' },
      failing.deps,
    );
    expect(await lastSearchStatus(env.DB)).toMatchObject({
      ok: false,
      error: 'Error: Workers AI is down',
    });
  });
});
