/**
 * API catalog (RFC 9727) and the description it points to (docs/DESIGN.md §9c).
 *
 * promptshare.cc has no HTTP API of its own: the website is pages and forms. The one API is the
 * MCP endpoint on the 2earl gateway, so the catalog lists that, with what really exists for it:
 * its documentation here, the gateway's OAuth metadata and health check, and a small OpenAPI
 * description of the endpoint (one POST that carries JSON-RPC). The tools themselves are listed
 * by the endpoint (`tools/list`), not here, so this can't drift from them.
 */

export const CATALOG_TYPE =
  'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"';

interface Addresses {
  /** https://promptshare.cc */
  site: string;
  /** https://mcp.2earl.com/promptshare */
  mcp: string;
  /** https://login.2earl.com */
  authorizationServer: string;
}

export function apiCatalog({ site, mcp }: Addresses) {
  const gateway = new URL(mcp);
  return {
    linkset: [
      {
        anchor: mcp,
        'service-desc': [{ href: `${site}/openapi.json`, type: 'application/openapi+json' }],
        'service-doc': [{ href: `${site}/connect`, type: 'text/html' }],
        'service-meta': [
          {
            href: `${gateway.origin}/.well-known/oauth-protected-resource${gateway.pathname}`,
            type: 'application/json',
          },
        ],
        status: [{ href: `${gateway.origin}/healthz`, type: 'text/plain' }],
      },
    ],
  };
}

export function openApi({ site, mcp, authorizationServer }: Addresses) {
  return {
    openapi: '3.1.0',
    info: {
      title: 'Prompt Share (MCP endpoint)',
      version: '1',
      summary: 'Your prompts and shared sessions, for AI assistants.',
      description:
        'A Model Context Protocol (MCP) server over Streamable HTTP: every call is a JSON-RPC 2.0 message sent with POST. Connect an MCP client to this address instead of calling it by hand. The tools and their inputs are listed by the endpoint itself (method `tools/list`).',
      contact: { name: '2earl', url: `${site}/contact` },
      termsOfService: 'https://2earl.com/terms',
    },
    externalDocs: { description: 'How to connect', url: `${site}/connect` },
    servers: [{ url: mcp }],
    security: [{ oauth: [] }],
    paths: {
      '/': {
        post: {
          operationId: 'mcp',
          summary: 'Send one MCP message (JSON-RPC 2.0)',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/JsonRpc' } } },
          },
          responses: {
            '200': {
              description: 'The JSON-RPC answer, as JSON or as an event stream.',
              content: {
                'application/json': { schema: { $ref: '#/components/schemas/JsonRpc' } },
                'text/event-stream': { schema: { type: 'string' } },
              },
            },
            '202': { description: 'A notification was accepted; there is no answer.' },
            '401': {
              description:
                'No valid access token. The WWW-Authenticate header names the OAuth metadata.',
            },
            '403': { description: 'The token lacks the permission this tool needs.' },
          },
        },
      },
    },
    components: {
      schemas: {
        JsonRpc: {
          type: 'object',
          required: ['jsonrpc'],
          properties: {
            jsonrpc: { const: '2.0' },
            id: { type: ['string', 'number', 'null'] },
            method: { type: 'string', examples: ['initialize', 'tools/list', 'tools/call'] },
            params: { type: 'object' },
            result: {},
            error: { type: 'object' },
          },
        },
      },
      securitySchemes: {
        oauth: {
          type: 'oauth2',
          description:
            'OAuth 2.1 with PKCE at login.2earl.com. Clients find the endpoints through the protected-resource metadata named in the API catalog.',
          flows: {
            authorizationCode: {
              authorizationUrl: `${authorizationServer}/authorize`,
              tokenUrl: `${authorizationServer}/oauth/token`,
              scopes: {
                'mcp:promptshare.read': 'Read your prompts and public prompts in Prompt Share',
                'mcp:promptshare.write': 'Create, change and delete your prompts in Prompt Share',
                'mcp:promptshare.state':
                  'Save to and read your shared sessions in Prompt Share, including ones other people can see',
              },
            },
          },
        },
      },
    },
  };
}
