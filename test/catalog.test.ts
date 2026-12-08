import { exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

const get = (path: string, method = 'GET') =>
  exports.default.fetch(new Request(`https://promptshare.cc${path}`, { method }));

describe('API catalog (RFC 9727)', () => {
  it('lists the MCP endpoint with what exists for it', async () => {
    const response = await get('/.well-known/api-catalog');
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toContain('application/linkset+json');
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    const catalog = await response.json<{
      linkset: Record<string, { href: string }[] | string>[];
    }>();
    const [api] = catalog.linkset;
    expect(api?.anchor).toBe('https://mcp.2earl.com/promptshare');
    const href = (rel: string) => (api?.[rel] as { href: string }[])[0]?.href;
    expect(href('service-desc')).toBe('https://promptshare.cc/openapi.json');
    expect(href('service-doc')).toBe('https://promptshare.cc/connect');
    expect(href('service-meta')).toBe(
      'https://mcp.2earl.com/.well-known/oauth-protected-resource/promptshare',
    );
    expect(href('status')).toBe('https://mcp.2earl.com/healthz');
    expect((await get('/.well-known/api-catalog', 'HEAD')).status).toBe(200);
  });

  it('points to them from the public pages with Link headers', async () => {
    for (const method of ['GET', 'HEAD']) {
      const link = (await get('/', method)).headers.get('Link') ?? '';
      expect(link).toContain('</.well-known/api-catalog>; rel="api-catalog"');
      expect(link).toContain('</openapi.json>; rel="service-desc"');
      expect(link).toContain('</connect>; rel="service-doc"');
    }
    expect((await get('/connect')).headers.get('Link')).toContain('rel="api-catalog"');
    expect((await get('/contact')).headers.get('Link')).toBeNull();
  });

  it('says in /auth.md how an agent gets access, including agent registration at login', async () => {
    const response = await get('/auth.md');
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
    const text = await response.text();
    expect(text).toMatch(/^# Prompt Share auth\.md\n/);
    expect(text).toContain('`https://mcp.2earl.com/promptshare`');
    expect(text).toContain('https://login.2earl.com/oauth/register');
    expect(text).toContain(
      'https://mcp.2earl.com/.well-known/oauth-protected-resource/promptshare',
    );
    // Self-contained: audience, registration endpoints, methods, how the credential is used.
    expect(text).toContain('https://login.2earl.com/agent/identity');
    expect(text).toContain('`service_auth` (verified email): supported');
    expect(text).toContain('`anonymous` and ID-JAG: not supported');
    expect(text).toContain('grant_type=urn:workos:agent-auth:grant-type:claim');
    expect(text).toContain('"resource": "https://mcp.2earl.com/promptshare"');
    expect(text).toContain('Authorization: Bearer <access token>');
    expect(text).toContain('There is no anonymous access');
  });

  it('describes the website as a resource of login that takes no bearer token (RFC 9728)', async () => {
    const response = await get('/.well-known/oauth-protected-resource');
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toContain('application/json');
    const meta = await response.json<Record<string, unknown>>();
    expect(meta.resource).toBe('https://promptshare.cc');
    expect(meta.authorization_servers).toEqual(['https://login.2earl.com']);
    expect(meta.scopes_supported).toEqual(['promptshare:account']);
    expect(meta.bearer_methods_supported).toEqual([]);
    expect(meta.resource_documentation).toBe('https://promptshare.cc/auth.md');
  });

  it('publishes an MCP server card that matches the server', async () => {
    const response = await get('/.well-known/mcp/server-card.json');
    expect(response.status).toBe(200);
    const card = await response.json<Record<string, unknown>>();
    expect(card.serverInfo).toEqual({ name: 'promptshare', version: '0.1.0' });
    expect(card.name).toBe('promptshare');
    expect(card.transport).toEqual({
      type: 'streamable-http',
      endpoint: 'https://mcp.2earl.com/promptshare',
    });
    expect((card.remotes as { url: string }[])[0]?.url).toBe('https://mcp.2earl.com/promptshare');
    expect(card.capabilities).toEqual({ tools: {}, prompts: {} });
  });

  it("serves login's discovery documents unchanged, with login as issuer", async () => {
    for (const path of [
      '/.well-known/oauth-authorization-server',
      '/.well-known/openid-configuration',
    ]) {
      const response = await get(path);
      expect(response.status, path).toBe(200);
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
      const meta = await response.json<Record<string, unknown>>();
      expect(meta.issuer).toBe('https://login.2earl.com');
      expect(meta.jwks_uri).toBe('https://login.2earl.com/.well-known/jwks.json');
      expect(meta.path).toBe(path);
    }
  });

  it('describes the endpoint as it is: one POST carrying JSON-RPC, behind 2earl sign-in', async () => {
    const response = await get('/openapi.json');
    expect(response.headers.get('Content-Type')).toContain('application/openapi+json');
    const spec = await response.json<{
      openapi: string;
      servers: { url: string }[];
      paths: Record<string, Record<string, unknown>>;
      components: {
        securitySchemes: { oauth: { flows: { authorizationCode: Record<string, unknown> } } };
      };
    }>();
    expect(spec.openapi).toBe('3.1.0');
    expect(spec.servers[0]?.url).toBe('https://mcp.2earl.com/promptshare');
    expect(Object.keys(spec.paths)).toEqual(['/']);
    expect(Object.keys(spec.paths['/'] ?? {})).toEqual(['post']);
    const flow = spec.components.securitySchemes.oauth.flows.authorizationCode;
    expect(flow.tokenUrl).toBe('https://login.2earl.com/oauth/token');
    expect(Object.keys(flow.scopes as object)).toContain('mcp:promptshare.state');
  });

  it('serves the OpenAI plugin walkthrough video from static assets', async () => {
    const response = await get('/demo-openai.mp4', 'HEAD');
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toContain('video/mp4');
  });
});
