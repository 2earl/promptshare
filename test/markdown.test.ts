import { exports } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { toMarkdown, wantsMarkdown } from '../src/web/markdown';
import { resetDatabase } from './helpers';

function get(path: string, headers: Record<string, string> = {}) {
  return exports.default.fetch(new Request(`https://promptshare.cc${path}`, { headers }));
}

describe('markdown for agents', () => {
  beforeEach(resetDatabase);

  it('reads the Accept header', () => {
    expect(wantsMarkdown('text/markdown')).toBe(true);
    expect(wantsMarkdown('text/html;q=0.8, text/markdown, */*;q=0.1')).toBe(true);
    expect(wantsMarkdown('text/markdown;q=0')).toBe(false);
    expect(wantsMarkdown('text/html,application/xhtml+xml,*/*;q=0.8')).toBe(false);
    expect(wantsMarkdown(undefined)).toBe(false);
  });

  it('answers the public pages in Markdown when asked, and in HTML otherwise', async () => {
    const response = await get('/connect', { Accept: 'text/markdown' });
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
    expect(response.headers.get('Vary')).toContain('Accept');
    expect(Number(response.headers.get('X-Markdown-Tokens'))).toBeGreaterThan(100);
    expect(response.headers.get('Content-Signal')).toBe('search=yes, ai-input=yes, ai-train=yes');
    expect(response.headers.get('X-Robots-Tag')).toBeNull();
    const markdown = await response.text();
    expect(markdown).toMatch(
      /^---\ntitle: "Connect Prompt Share to Claude, ChatGPT, Codex and Gemini"/,
    );
    expect(markdown).toContain('url: "https://promptshare.cc/connect"');
    expect(markdown).toContain('# How to connect');
    expect(markdown).toContain('`https://mcp.2earl.com/promptshare`');
    expect(markdown).toContain('1. **Add the address** In your assistant');
    // Each assistant by name, with the command to paste; no buttons.
    expect(markdown).toContain('**Codex**');
    expect(markdown).toContain('`codex mcp login promptshare`');
    expect(markdown).not.toContain('Copied');
    expect(markdown).toContain(
      '| `search_prompts` | Search by words or tag, page by page; or list the newest |',
    );
    expect(markdown).not.toMatch(/<[a-z]/);

    const html = await get('/connect', { Accept: 'text/html,*/*;q=0.8' });
    expect(html.headers.get('Content-Type')).toContain('text/html');
    expect(html.headers.get('Vary')).toContain('Accept');
  });

  it('gives the start page without its drawing, with links made absolute, in the language asked', async () => {
    const markdown = await (await get('/', { Accept: 'text/markdown' })).text();
    expect(markdown).toContain('# Prompt Share: write a prompt once. Use it in every assistant.');
    expect(markdown).toContain('[Connect your assistant](https://promptshare.cc/connect)');
    expect(markdown).toContain('## Shared sessions');
    expect(markdown).toContain(
      '[Connect your assistant](https://promptshare.cc/connect) [Sign in with 2earl](https://promptshare.cc/signin)',
    );
    expect(markdown).toContain('`https://mcp.2earl.com/promptshare`');
    expect(markdown).not.toContain('{{focus}}');
    const turkish = await (await get('/?lang=tr', { Accept: 'text/markdown' })).text();
    expect(turkish).toContain('url: "https://promptshare.cc/?lang=tr"');
    expect(turkish).toContain('[Asistanınızı bağlayın](https://promptshare.cc/connect)');
  });

  it('never lets markup through, however it is put together', () => {
    const markdown = toMarkdown(
      '<main><p>a <scr<b>ipt>alert(1)</scr</b>ipt> b &lt;script&gt; &#60;img&gt;</p><table><tr><th>x</th></tr><tr><td>a\\|b</td></tr></table></main>',
    );
    expect(markdown).not.toMatch(/<[a-z]/i);
    expect(markdown).toContain('&lt;script>');
    expect(markdown).toContain('a\\\\\\|b');
  });

  it('keeps every other page as HTML', async () => {
    const response = await get('/contact', { Accept: 'text/markdown' });
    expect(response.headers.get('Content-Type')).toContain('text/html');
    expect(response.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
  });
});
