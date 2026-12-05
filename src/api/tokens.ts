import { audit } from '../audit';
import { randomToken, secretHash } from '../web/auth';

/**
 * Personal API tokens (docs/DESIGN.md §6b). A signed-in person creates one on the website for
 * their own scripts and tools; it acts as them, within the permissions they ticked, until it
 * expires or they revoke it. Only its HMAC (keyed with SESSION_PEPPER) is stored.
 */

/** What a token may do. `write` includes `read`; `sessions` is separate, as for assistants. */
export const API_SCOPES = ['read', 'write', 'sessions'] as const;
export type ApiScope = (typeof API_SCOPES)[number];

export const SCOPE_TEXT: Record<ApiScope, string> = {
  read: 'Read your prompts and skills, those shared with you, and public ones',
  write: 'Create, change and delete your prompts and skills',
  sessions: 'Read and write your shared sessions, including ones other people can see',
};

export const TOKEN_LIMITS = {
  perUser: 10,
  name: 60,
  /** Lifetimes to choose from, in days. */
  lifetimes: [30, 90, 365] as const,
} as const;

/** Tokens start with this, so secret scanners and people can recognise them. */
export const TOKEN_PREFIX = 'ps_';

/** last_used_at is written at most this often per token. */
const TOUCH_SECONDS = 5 * 60;

export class TokenError extends Error {
  override name = 'TokenError';
}

export interface ApiToken {
  id: string;
  name: string;
  /** The first characters of the token, to recognise it. */
  prefix: string;
  scopes: ApiScope[];
  createdAt: number;
  expiresAt: number;
  lastUsedAt: number | null;
}

/** Who is calling the API: the token's owner and what the token may do. */
export interface ApiCaller {
  uid: string;
  tokenId: string;
  prefix: string;
  scopes: ReadonlySet<ApiScope>;
}

interface TokenRow {
  id: string;
  uid: string;
  name: string;
  prefix: string;
  scopes: string;
  created_at: number;
  expires_at: number;
  last_used_at: number | null;
}

const toToken = (row: TokenRow): ApiToken => ({
  id: row.id,
  name: row.name,
  prefix: row.prefix,
  scopes: JSON.parse(row.scopes) as ApiScope[],
  createdAt: row.created_at,
  expiresAt: row.expires_at,
  lastUsedAt: row.last_used_at,
});

export const isApiScope = (value: unknown): value is ApiScope =>
  typeof value === 'string' && (API_SCOPES as readonly string[]).includes(value);

/** Whether the caller may do what needs `scope`. */
export function apiAllows(caller: ApiCaller, scope: ApiScope): boolean {
  return caller.scopes.has(scope) || (scope === 'read' && caller.scopes.has('write'));
}

/** The caller's tokens, newest first; expired ones are not listed (and are deleted daily). */
export async function listTokens(db: D1Database, uid: string, now: number): Promise<ApiToken[]> {
  const { results } = await db
    .prepare('SELECT * FROM api_tokens WHERE uid = ? AND expires_at > ? ORDER BY created_at DESC')
    .bind(uid, now)
    .all<TokenRow>();
  return results.map(toToken);
}

/** Creates a token. Returns it once, in full; afterwards only its prefix is known. */
export async function createToken(
  env: Env,
  uid: string,
  now: number,
  input: { name: string; scopes: string[]; days: number },
): Promise<{ token: string; record: ApiToken }> {
  const name = input.name.trim();
  if (!name) throw new TokenError('Give the token a name, so you know later what it is for.');
  if (name.length > TOKEN_LIMITS.name)
    throw new TokenError(`The name can be at most ${String(TOKEN_LIMITS.name)} characters.`);
  const scopes = API_SCOPES.filter((s) => input.scopes.includes(s));
  if (scopes.length === 0) throw new TokenError('Choose at least one permission.');
  if (!(TOKEN_LIMITS.lifetimes as readonly number[]).includes(input.days))
    throw new TokenError('Choose how long the token works.');
  if ((await listTokens(env.DB, uid, now)).length >= TOKEN_LIMITS.perUser) {
    throw new TokenError(
      `You have ${String(TOKEN_LIMITS.perUser)} tokens, the most one account can. Revoke one first.`,
    );
  }
  const token = `${TOKEN_PREFIX}${randomToken(32)}`;
  const record: ApiToken = {
    id: crypto.randomUUID(),
    name,
    prefix: token.slice(0, TOKEN_PREFIX.length + 6),
    scopes,
    createdAt: now,
    expiresAt: now + input.days * 24 * 60 * 60,
    lastUsedAt: null,
  };
  await env.DB.prepare(
    `INSERT INTO api_tokens (id, uid, name, prefix, token_hash, scopes, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      record.id,
      uid,
      name,
      record.prefix,
      await secretHash(env.SESSION_PEPPER, 'api-token', token),
      JSON.stringify(scopes),
      now,
      record.expiresAt,
    )
    .run();
  await audit(env.DB, now, 'api_token.created', {
    actorUserId: uid,
    detail: { token: record.id, scopes },
  });
  return { token, record };
}

export async function revokeToken(
  db: D1Database,
  uid: string,
  now: number,
  id: string,
): Promise<boolean> {
  const { meta } = await db
    .prepare('DELETE FROM api_tokens WHERE id = ? AND uid = ?')
    .bind(id, uid)
    .run();
  if (meta.changes > 0) {
    await audit(db, now, 'api_token.revoked', { actorUserId: uid, detail: { token: id } });
  }
  return meta.changes > 0;
}

/** The caller a bearer token belongs to, or null for anything unknown or expired. */
export async function verifyToken(env: Env, now: number, token: string): Promise<ApiCaller | null> {
  if (!token.startsWith(TOKEN_PREFIX) || token.length > 100) return null;
  const row = await env.DB.prepare('SELECT * FROM api_tokens WHERE token_hash = ?')
    .bind(await secretHash(env.SESSION_PEPPER, 'api-token', token))
    .first<TokenRow>();
  if (!row || row.expires_at <= now) return null;
  if (row.last_used_at === null || now - row.last_used_at > TOUCH_SECONDS) {
    await env.DB.prepare('UPDATE api_tokens SET last_used_at = ? WHERE id = ?')
      .bind(now, row.id)
      .run();
  }
  return {
    uid: row.uid,
    tokenId: row.id,
    prefix: row.prefix,
    scopes: new Set(JSON.parse(row.scopes) as ApiScope[]),
  };
}

/** Daily: expired tokens go. */
export async function tokenCleanup(db: D1Database, now: number): Promise<void> {
  await db.prepare('DELETE FROM api_tokens WHERE expires_at <= ?').bind(now).run();
}
