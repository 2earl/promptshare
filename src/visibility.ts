/**
 * Who can see a prompt or a skill (docs/DESIGN.md §4.5, owner 2026-12-05):
 * - `private`: its owner, and the people they shared it with (§4.1);
 * - `users`: every signed-in 2earl user;
 * - `web`: anyone, signed in or not, and search engines.
 *
 * Stored as `visibility` ('private' | 'public') and `audience` ('users' | 'web'), so the database
 * kept what the earlier code wrote. `audience` means nothing while `visibility` is private.
 * Sessions stay private: they are shared only by invitation.
 */

export const VISIBILITIES = ['private', 'users', 'web'] as const;
export type Visibility = (typeof VISIBILITIES)[number];
export type Audience = Exclude<Visibility, 'private'>;

export function isAudience(value: unknown): value is Audience {
  return value === 'users' || value === 'web';
}

export function isVisibility(value: unknown): value is Visibility {
  return value === 'private' || isAudience(value);
}

export function visibilityOf(row: { visibility: string; audience: string }): Visibility {
  if (row.visibility !== 'public') return 'private';
  return row.audience === 'web' ? 'web' : 'users';
}

export const isPublic = (visibility: Visibility) => visibility !== 'private';
