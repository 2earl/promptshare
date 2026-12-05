import { z } from 'zod';
import { SERVER_INFO } from '../tools';
import * as S from './schemas';
import { API_BASE, ENDPOINTS, type Endpoint } from './routes';
import { SCOPE_TEXT } from './tokens';

/**
 * The OpenAPI 3.1 document of the REST API (docs/DESIGN.md §6b), made from ENDPOINTS and the zod
 * schemas: what the routes accept is what the document says. Served at /api/v1/openapi.json.
 */

type Json = Record<string, unknown>;

/** JSON Schema for a zod schema; a named schema (`.meta({ id })`) is a $ref to its component. */
function schemaOf(schema: z.ZodType, io: 'input' | 'output'): Json {
  const id = (schema.meta() as { id?: string } | undefined)?.id;
  if (id) return { $ref: `#/components/schemas/${id}` };
  const json = z.toJSONSchema(schema, { io, unrepresentable: 'any' }) as Json;
  delete json.$schema;
  delete json.$defs;
  return JSON.parse(JSON.stringify(json).replaceAll('#/$defs/', '#/components/schemas/')) as Json;
}

/** Every named schema of the API, as components. */
function componentSchemas(): Json {
  const ids = new Set(
    Object.values(S)
      .map((v) =>
        v instanceof z.ZodType ? (v.meta() as { id?: string } | undefined)?.id : undefined,
      )
      .filter((v): v is string => typeof v === 'string'),
  );
  const { schemas } = z.toJSONSchema(z.globalRegistry, {
    io: 'output',
    unrepresentable: 'any',
    uri: (name) => `#/components/schemas/${name}`,
  }) as { schemas: Record<string, Json> };
  const out: Json = {};
  for (const [name, schema] of Object.entries(schemas)) {
    if (!ids.has(name)) continue;
    const clean = Object.fromEntries(
      Object.entries(schema).filter(([key]) => !['$schema', '$id', 'id'].includes(key)),
    );
    out[name] = clean;
  }
  return out;
}

function parametersOf(e: Endpoint): Json[] {
  const path = [...e.path.matchAll(/\{(\w+)\}/g)].map((m) => ({
    name: m[1],
    in: 'path',
    required: true,
    schema: { type: 'string' },
  }));
  const query = e.query
    ? Object.entries(e.query.shape as Record<string, z.ZodType>).map(([name, field]) => {
        const schema = schemaOf(field, 'input');
        return {
          name,
          in: 'query',
          required: !field.safeParse(undefined).success,
          ...(typeof schema.description === 'string' ? { description: schema.description } : {}),
          schema,
        };
      })
    : [];
  return [...path, ...query];
}

export function openApiDocument(site: string): Json {
  const components = componentSchemas();
  const paths: Record<string, Json> = {};
  const error = { $ref: '#/components/responses/Error' };
  for (const e of ENDPOINTS) {
    const operation: Json = {
      operationId: `${e.method.toLowerCase()}${e.path.replace(/\{(\w+)\}/g, 'By_$1').replace(/[^A-Za-z0-9_]+(\w)?/g, (_, c: string | undefined) => (c ? c.toUpperCase() : ''))}`,
      summary: e.summary,
      tags: [e.group],
      ...(e.scope
        ? {
            description: `Needs the \`${e.scope}\` permission: ${SCOPE_TEXT[e.scope].toLowerCase()}.`,
          }
        : {}),
      parameters: parametersOf(e),
      ...(e.body
        ? {
            requestBody: {
              required: true,
              content: { 'application/json': { schema: schemaOf(e.body, 'input') } },
            },
          }
        : {}),
      responses: {
        ...(e.response === null
          ? { '204': { description: 'Done.' } }
          : e.response === 'markdown'
            ? {
                '200': {
                  description: 'The SKILL.md file.',
                  content: { 'text/markdown': { schema: { type: 'string' } } },
                },
              }
            : {
                [String(e.status ?? 200)]: {
                  description: 'OK',
                  content: {
                    'application/json': { schema: schemaOf(e.response, 'output') },
                  },
                },
              }),
        '400': error,
        '401': error,
        '403': error,
        '404': error,
        '429': error,
        ...(e.path.endsWith('/brief') ? { '409': error } : {}),
      },
    };
    const key = e.path;
    paths[key] = { ...(paths[key] ?? {}), [e.method.toLowerCase()]: operation };
  }
  return {
    openapi: '3.1.0',
    info: {
      title: 'Prompt Share API',
      version: '1.0.0',
      summary: 'Your prompts, skills and shared sessions, for your own scripts and tools.',
      description: `The same things your assistant does through the MCP server, over HTTP with a personal API token. Create a token at ${site}/account/tokens (signed in); guide at ${site}/api. Publishing, sharing with someone new and inviting people happen only on the website.`,
      contact: { name: 'Prompt Share', url: `${site}/contact` },
      termsOfService: 'https://2earl.com/terms',
      'x-server-version': SERVER_INFO.version,
    },
    servers: [{ url: `${site}${API_BASE}` }],
    security: [{ token: [] }],
    tags: [
      { name: 'Account' },
      { name: 'Prompts' },
      { name: 'Skills' },
      { name: 'Tags' },
      { name: 'Sessions' },
    ],
    externalDocs: { url: `${site}/api`, description: 'Guide' },
    paths,
    components: {
      securitySchemes: {
        token: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'ps_…',
          description: `A personal API token from ${site}/account/tokens, with the permissions read, write or sessions.`,
        },
      },
      responses: {
        Error: {
          description: 'What went wrong, as a code and a sentence.',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
        },
      },
      schemas: components,
    },
  };
}
