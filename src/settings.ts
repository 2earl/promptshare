/** Settings admins manage at /admin/settings (docs/DESIGN.md §8, §8a). */

export const SETTINGS = {
  /**
   * Email reporters a confirmation of receipt and the decision (DSA Art. 16(4), 16(5)) from
   * noreply@promptshare.cc. Needs the Workers Paid plan and promptshare.cc onboarded to Email
   * Sending; off until the owner turns it on.
   */
  emailReporters: 'email_reporters',
  /**
   * Claude's evaluations (docs/DESIGN.md §8a). `evaluate_private` is also read by the triggers of
   * migration 0014, `block_automatically` is on since migration 0015, and the published terms (§8) say so.
   */
  evaluationPaused: 'evaluation_paused',
  evaluatePrivate: 'evaluate_private',
  blockAutomatically: 'block_automatically',
  evaluationModel: 'evaluation_model',
  evaluationsPerDay: 'evaluations_per_day',
} as const;

export async function readSetting(db: D1Database, key: string): Promise<string | null> {
  const row = await db
    .prepare('SELECT value FROM settings WHERE key = ?')
    .bind(key)
    .first<{ value: string }>();
  return row?.value ?? null;
}

export async function isOn(db: D1Database, key: string): Promise<boolean> {
  return (await readSetting(db, key)) === 'on';
}

export async function setSetting(
  db: D1Database,
  key: string,
  value: string,
  now: number,
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    )
    .bind(key, value, now)
    .run();
}

export async function setSwitch(
  db: D1Database,
  key: string,
  on: boolean,
  now: number,
): Promise<void> {
  await setSetting(db, key, on ? 'on' : 'off', now);
}
