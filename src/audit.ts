/** Security log (docs/DESIGN.md §7): names of actions and IDs, never prompt or session content. */

export type AuditEvent =
  | 'prompt.created'
  | 'prompt.updated'
  | 'prompt.published'
  | 'prompt.unpublished'
  | 'prompt.deleted'
  | 'prompt.copied'
  | 'prompt.restored'
  | 'prompt.shared'
  | 'prompt.unshared'
  | 'skill.created'
  | 'skill.updated'
  | 'skill.published'
  | 'skill.unpublished'
  | 'skill.deleted'
  | 'skill.copied'
  | 'skill.restored'
  | 'skill.shared'
  | 'skill.unshared'
  | 'session.created'
  | 'session.entry_added'
  | 'session.brief_updated'
  | 'session.entry_refused'
  | 'api_token.created'
  | 'api_token.revoked'
  | 'user.deleted'
  // The feedback board (docs/DESIGN.md §9e).
  | 'feedback.posted'
  | 'feedback.deleted'
  // Moderation (docs/DESIGN.md §8a): what Claude blocked, and what each admin did.
  | 'evaluation.blocked'
  | 'admin.decided'
  | 'admin.approved'
  | 'admin.confirmed'
  | 'admin.evaluation_requested'
  | 'admin.message_closed'
  | 'admin.private_viewed'
  | 'admin.settings_changed'
  | 'admin.feedback_answered'
  | 'admin.feedback_hidden'
  | 'admin.search_action';

export const AUDIT_RETENTION_SECONDS = 90 * 24 * 60 * 60;

export async function audit(
  db: D1Database,
  now: number,
  event: AuditEvent,
  fields: { actorUserId?: string; clientId?: string; detail?: Record<string, unknown> } = {},
): Promise<void> {
  await db
    .prepare(
      'INSERT INTO audit_events (id, at, event, actor_user_id, client_id, detail) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .bind(
      crypto.randomUUID(),
      now,
      event,
      fields.actorUserId ?? null,
      fields.clientId ?? null,
      fields.detail ? JSON.stringify(fields.detail) : null,
    )
    .run();
}
