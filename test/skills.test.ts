import { exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { connect, resetDatabase } from './helpers';

const get = (path: string) => exports.default.fetch(new Request(`https://promptshare.cc${path}`));

describe('agent skills discovery', () => {
  it('lists one skill whose digest is the hash of the bytes served', async () => {
    const response = await get('/.well-known/agent-skills/index.json');
    expect(response.status).toBe(200);
    const index = await response.json<{
      $schema: string;
      skills: { name: string; type: string; description: string; url: string; digest: string }[];
    }>();
    expect(index.$schema).toBe('https://schemas.agentskills.io/discovery/0.2.0/schema.json');
    expect(index.skills).toHaveLength(1);
    const [skill] = index.skills;
    expect(skill?.name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(skill?.type).toBe('skill-md');
    const file = await get(new URL(skill?.url ?? '').pathname);
    expect(file.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    const hex = [...hash].map((b) => b.toString(16).padStart(2, '0')).join('');
    expect(skill?.digest).toBe(`sha256:${hex}`);
    const text = new TextDecoder().decode(bytes);
    expect(
      text.startsWith(
        `---\nname: ${skill?.name ?? ''}\ndescription: ${skill?.description ?? ''}\n---\n`,
      ),
    ).toBe(true);
  });

  it('names only tools the server has', async () => {
    const text = await (await get('/.well-known/agent-skills/prompt-share/SKILL.md')).text();
    await resetDatabase();
    const { tools } = await (await connect('user-1')).listTools();
    const TOOL_NAMES = tools.map((t) => t.name);
    const named = [...text.matchAll(/`([a-z]+(?:_[a-z]+)+)`/g)].map((m) => m[1] ?? '');
    expect(named.length).toBeGreaterThan(10);
    for (const name of named) expect(TOOL_NAMES, name).toContain(name);
  });
});
