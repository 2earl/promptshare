/**
 * API catalog (RFC 9727) and the description it points to (docs/DESIGN.md §9c).
 *
 * promptshare.cc has no HTTP API of its own: the website is pages and forms. The one API is the
 * MCP endpoint on the 2earl gateway, so the catalog lists that, with what really exists for it:
 * its documentation here, the gateway's OAuth metadata and health check, and a small OpenAPI
 * description of the endpoint (one POST that carries JSON-RPC). The tools themselves are listed
 * by the endpoint (`tools/list`), not here, so this can't drift from them.
 */

import { TOKEN_LIMITS } from '../api/tokens';
import { PROMPT_LIMITS } from '../prompts';
import { SESSION_LIMITS } from '../sessions';
import { SHARE_LIMITS } from '../shares';
import { SKILL_LIMITS } from '../skills';
import { SERVER_INFO } from '../tools';
import { ASSISTANT_GUIDES } from './pages';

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
      // The REST API for people's own scripts (docs/DESIGN.md §6b).
      {
        anchor: `${site}/api/v1`,
        'service-desc': [{ href: `${site}/api/v1/openapi.json`, type: 'application/openapi+json' }],
        'service-doc': [{ href: `${site}/api`, type: 'text/html' }],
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
                'mcp:promptshare.read':
                  'Read your prompts and skills, and public ones, in Prompt Share',
                'mcp:promptshare.write':
                  'Create, change and delete your prompts and skills in Prompt Share',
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

/**
 * `/auth.md`: how an agent gets access, in words an agent can read. It states only what login
 * and the gateway do today. An agent always acts for a person who signs in and grants
 * permissions. Agent registration (auth.md `service_auth`) is login's: its metadata carries the
 * `agent_auth` block (2earl/login DESIGN §4.43), and this page names the endpoints, so it also
 * stands on its own for a reader that never fetches that metadata.
 */
export function authMd({ site, mcp, authorizationServer }: Addresses): string {
  const gateway = new URL(mcp);
  return `# Prompt Share auth.md

How an AI agent or MCP client gets access to Prompt Share.

## Who this is for

AI agents and MCP clients that act for a person. Access always belongs to a person with a 2earl
account (or one they create while approving): they choose what the agent may do and can take it
back at any time. There is no anonymous access.

## The resource

- Endpoint (MCP, Streamable HTTP): \`${mcp}\`
- Protected resource metadata (RFC 9728): ${gateway.origin}/.well-known/oauth-protected-resource${gateway.pathname}
- Authorization server: ${authorizationServer}
- Authorization server metadata (RFC 8414): ${authorizationServer}/.well-known/oauth-authorization-server (its \`agent_auth\` block describes agent registration)

## Agent registration (auth.md)

Registration methods:

- \`service_auth\` (verified email): supported. Older agents can send
  \`{ "type": "identity_assertion", "assertion_type": "verified_email", "assertion": "<email>" }\`.
- \`anonymous\` and ID-JAG: not supported.

Ask the person for their email address and for consent first. Then:

1. **Register.** \`POST ${authorizationServer}/agent/identity\` (also \`/agent/auth\`) with JSON:
   \`{ "type": "service_auth", "login_hint": "<their email>", "resource": "${mcp}", "scope": "mcp:promptshare.read mcp:promptshare.write mcp:promptshare.state", "agent_name": "<your name>" }\`.
   The answer has a secret \`claim_token\` and \`claim\` with \`user_code\` and
   \`verification_uri_complete\`.
2. **Claim.** Show the person the link and the code. They sign in with that email address (or
   create an account), check the code and approve. No other account can approve it. The code
   lasts 10 minutes; \`POST ${authorizationServer}/agent/identity/claim\` with the
   \`claim_token\` shows it again.
3. **Get the credential.** Poll \`${authorizationServer}/oauth/token\` (form) every 5 seconds with
   \`grant_type=urn:workos:agent-auth:grant-type:claim\` and \`claim_token\`. You get
   \`authorization_pending\` until they approve, then an access token for the endpoint above
   and a refresh token.

## Registering an OAuth client instead

MCP clients that send the person to a browser can use the ordinary flow. Register with either of
these; neither needs a person at 2earl to approve it:

1. **Client ID metadata document (preferred).** Use an HTTPS URL you control as the \`client_id\`; the
   authorization server fetches the client's metadata from it.
2. **Dynamic client registration (RFC 7591).** POST the client's metadata to
   \`${authorizationServer}/oauth/register\`.

Registration names the client. It grants nothing until a person signs in and consents. Then use
OAuth 2.1 authorization code with PKCE (\`S256\`):

1. Send the person to \`${authorizationServer}/authorize\` with \`resource=${mcp}\` and the
   scopes you need.
2. Exchange the code at \`${authorizationServer}/oauth/token\`.
3. Refresh with the refresh token. Revoke at \`${authorizationServer}/oauth/revoke\`.

## Scopes

- \`mcp:promptshare.read\`: read the person's prompts and skills, those shared with them, and public ones
- \`mcp:promptshare.write\`: create, change and delete the person's prompts and skills
- \`mcp:promptshare.state\`: save to and read the person's shared sessions

Ask only for what you use. The person can tick fewer than you asked for.

## Using the credential

The credential is an OAuth access token. Send it with every request to the endpoint: \`Authorization: Bearer <access token>\`. A request
without a valid token gets \`401\` with a \`WWW-Authenticate\` header that names the metadata
above. A tool the token has no permission for answers \`403\`.

## promptshare.cc itself

\`${site}/.well-known/oauth-protected-resource\` describes the website as a resource. Its tokens are
for the website's own sign-in only and it accepts no bearer token, so agents use the MCP endpoint
above.

## More

- For people: ${site}/connect
- API catalog (RFC 9727): ${site}/.well-known/api-catalog
- Contact: ${site}/contact
`;
}

/**
 * Protected resource metadata (RFC 9728) for promptshare.cc itself. login registers the site as a
 * resource: its sign-in tokens are issued for `https://promptshare.cc` with `promptshare:account`,
 * a scope only the site's own client may ask for. The site uses that token for its sign-in and
 * takes no bearer token from anyone, hence the empty `bearer_methods_supported` (RFC 9728 §2).
 * What an agent can use is the MCP endpoint, which `resource_documentation` explains.
 */
export function protectedResource({ site, authorizationServer }: Addresses) {
  return {
    resource: site,
    resource_name: 'Prompt Share website',
    authorization_servers: [authorizationServer],
    scopes_supported: ['promptshare:account'],
    bearer_methods_supported: [],
    resource_documentation: `${site}/auth.md`,
    resource_policy_uri: 'https://2earl.com/privacy',
    resource_tos_uri: 'https://2earl.com/terms',
  };
}

/**
 * MCP Server Card (SEP-2127) at `/.well-known/mcp/server-card.json`. Name and version are the ones
 * the server itself answers `initialize` with, so they can't drift. The SEP's own fields (`remotes`
 * with the protocol versions the SDK speaks) come first; `serverInfo`, `transport` and
 * `capabilities` are there for discovery tools that read the older draft. Capabilities list only
 * what the server declares: tools and prompts, no resources. The tools and prompts themselves
 * depend on who signed in and are listed by the endpoint, not here.
 */
export function serverCard({ site, mcp }: Addresses) {
  return {
    name: SERVER_INFO.name,
    title: 'Prompt Share',
    version: SERVER_INFO.version,
    description:
      'Your prompts, skills and the state of your conversations, in any assistant: save, find and fill in prompts; keep and install skills; keep and share sessions with a brief, decisions and tasks.',
    websiteUrl: site,
    repository: { url: 'https://github.com/2earl/promptshare', source: 'github' },
    remotes: [
      {
        type: 'streamable-http',
        url: mcp,
        supportedProtocolVersions: ['2025-11-25', '2025-06-18', '2025-03-26'],
      },
    ],
    serverInfo: { ...SERVER_INFO },
    transport: { type: 'streamable-http', endpoint: mcp },
    capabilities: { tools: {}, prompts: {} },
    authentication: { required: true, schemes: ['oauth2'] },
    documentation: `${site}/connect`,
  };
}

/**
 * Concise Markdown index of the site for AI assistants and crawlers (llmstxt.org).
 */
export function llmsTxt({ site, mcp, authorizationServer }: Addresses): string {
  return `# Prompt Share

> Prompt Share (${site}) is a free MCP server by 2earl for saving reusable prompts (with \`{{variables}}\` and version history), agent skills (SKILL.md, with version history) and encrypted shared conversation sessions (brief, decisions, questions, tasks) across Claude, Claude Code, ChatGPT, Codex, Gemini, Gemini CLI, Antigravity, Cursor, VS Code, Docker MCP Toolkit, and any MCP client. Prompts and skills are private, shared by email, public to 2earl users, or published on the web.

## Public pages

- [Start page](${site}/): Overview of Prompt Share, how it works in three steps, and frequently asked questions.
- [How to connect](${site}/connect): Setup instructions for Claude, Claude Code, ChatGPT, Codex, Gemini CLI, Gemini, Antigravity, Cursor, VS Code, and Docker MCP Toolkit; examples; the full list of MCP tools; data storage; limits; troubleshooting.
- [Compare Prompt Share](${site}/compare): How Prompt Share compares to browser extensions, built-in assistant Projects/GPTs, and local Markdown files.
${ASSISTANT_GUIDES.map((g) => `- [Add Prompt Share to ${g.name}](${site}/connect/${g.slug}): Step-by-step setup for ${g.name}.`).join('\n')}
- [Public prompts](${site}/explore) and [public skills](${site}/explore/skills): Prompts and skills 2earl users published on the web; each skill downloads as SKILL.md at \`/s/<id>/SKILL.md\`.
- [Pricing and limits (Markdown)](${site}/pricing.md): Structured pricing ($0 free tier) and exact account limits for AI agents.
- [Turkish start page](${site}/?lang=tr): Start page in Turkish.
- [Turkish setup guide](${site}/connect?lang=tr): How to connect in Turkish.
- [Turkish comparison](${site}/compare?lang=tr): Comparison page in Turkish.

The start page, How to connect, Compare, API guide, and each assistant's guide also return Markdown when requested with \`Accept: text/markdown\`; a published skill's page returns its SKILL.md.

## REST API

- [API guide](${site}/api): The REST API at ${site}/api/v1 for your own scripts: prompts, skills (SKILL.md downloads), tags and shared sessions, with a personal API token a signed-in person creates at ${site}/account/tokens.
- [OpenAPI document](${site}/api/v1/openapi.json): Every endpoint with its parameters and answers.

## MCP & agent discovery

- MCP endpoint (Streamable HTTP, OAuth 2.1 via ${authorizationServer}): ${mcp}
- [Agent authentication guide](${site}/auth.md): OAuth client registration, agent registration (\`service_auth\`), and scopes.
- [MCP Server Card](${site}/.well-known/mcp/server-card.json): Machine-readable MCP server metadata.
- [Agent Skill](${site}/.well-known/agent-skills/prompt-share/SKILL.md): Usage guide and rules for AI agents.
- [API Catalog](${site}/.well-known/api-catalog): RFC 9727 linkset pointing to the MCP endpoint and OpenAPI description.
- [OpenAPI description](${site}/openapi.json): OpenAPI 3.1 description of the MCP endpoint.

## Policies & legal

- [Privacy policy](https://2earl.com/privacy)
- [Terms of use](https://2earl.com/terms)
- [Imprint](https://2earl.com/imprint)
`;
}

/**
 * Structured pricing and exact account limits in Markdown, for AI agents evaluating tools.
 * Numbers come directly from the service's own limit constants so this file cannot drift.
 */
export function pricingMd({ site, mcp }: Addresses): string {
  return `# Pricing — Prompt Share

> Prompt Share (${site}) is free with a 2earl account. No credit card is required, and there are no paid tiers or feature gates.

## Free (only tier)

- Price: $0/month (no billing, no trial expiry)
- Account required: Free 2earl account (sign in at https://login.2earl.com)
- Prompts: up to ${PROMPT_LIMITS.perUser.toLocaleString('en')} prompts per account, up to ${String(PROMPT_LIMITS.body / 1024)} KB per prompt, ${String(PROMPT_LIMITS.versions)} saved versions per prompt, with \`{{variables}}\`
- Agent skills (SKILL.md): up to ${String(SKILL_LIMITS.perUser)} skills per account, up to ${String(SKILL_LIMITS.body / 1024)} KB per skill, ${String(SKILL_LIMITS.versions)} saved versions per skill
- Shared sessions: up to ${String(SESSION_LIMITS.ownedPerUser)} owned sessions per account, up to ${String(SESSION_LIMITS.membersPerSession)} members per session, up to ${String(SESSION_LIMITS.perSession / 1024 / 1024)} MB per session, briefs up to ${String(SESSION_LIMITS.brief / 1024)} KB, entries up to ${String(SESSION_LIMITS.entry / 1024)} KB
- Private sharing: share any prompt or skill by email with up to ${String(SHARE_LIMITS.recipientsPerPrompt)} people
- Public publishing: publish prompts and skills to 2earl users or on the web
- MCP server: remote Streamable HTTP endpoint (${mcp}) with OAuth 2.1, 33 tools, works with Claude, Claude Code, ChatGPT, Codex, Gemini, Gemini CLI, Antigravity, Cursor, VS Code, Docker MCP Toolkit, and any MCP client
- REST API: ${site}/api/v1 with up to ${String(TOKEN_LIMITS.perUser)} personal API tokens per account, 120 requests/minute per token
- Privacy & hosting: EU-hosted, encrypted session text, never reads chat history, full GDPR data export and account deletion

## Links

- Setup guide: ${site}/connect
- Comparison: ${site}/compare
- REST API guide: ${site}/api
- Contact: ${site}/contact
`;
}
