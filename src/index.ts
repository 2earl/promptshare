import { createMcpHandler } from '@modelcontextprotocol/server';
import { WorkerEntrypoint } from 'cloudflare:workers';
import { deleteUserData, exportUserData } from './account';
import { AUDIT_RETENTION_SECONDS } from './audit';
import { callerFrom } from './caller';
import { evaluationCleanup, runEvaluations } from './evaluations';
import { moderationCleanup } from './moderation';
import { shareCleanup } from './shares';
import { tokenCleanup } from './api/tokens';
import { remindOwner } from './notices';
import { indexQueued, searchDeps } from './search';
import { HEARTBEAT, beat } from './system';
import { buildServer } from './tools';
import { createApp } from './web/app';

/**
 * Prompt Share's Worker (docs/DESIGN.md §3):
 * - `GatewayMcp`: the MCP tools, reachable only from the 2earl MCP gateway;
 * - `AccountEvents`: account deletion and export, reachable only from login;
 * - `fetch`: the website at promptshare.cc. It never reads `X-2earl-*` headers.
 */

const now = () => Math.floor(Date.now() / 1000);

/**
 * wrangler.jsonc: every minute, evaluations and the search index (and every tenth, the reminder);
 * else the clean-up.
 */
// Not exported: workerd accepts only handlers and entrypoints as exports of the main module
// (wrangler dev refuses to start otherwise).
const MINUTE_CRON = '* * * * *';

/** MCP over a Service Binding from the gateway (2earl/mcp docs/UPSTREAM_CONTRACT.md). */
export class GatewayMcp extends WorkerEntrypoint<Env> {
  override async fetch(request: Request): Promise<Response> {
    const caller = callerFrom(request.headers);
    if (!caller) return new Response('missing caller', { status: 400 });
    // Stateless: a fresh server per request, built for this caller.
    return createMcpHandler(() => buildServer(this.env, caller, now)).fetch(request);
  }
}

/** Called by login only (2earl/login src/services.ts). */
export class AccountEvents extends WorkerEntrypoint<Env> {
  async deleteUser(userId: string): Promise<void> {
    await deleteUserData(this.env.DB, userId, now());
  }

  async exportUser(userId: string): Promise<Record<string, unknown>> {
    return exportUserData(this.env.DB, this.env.STATE_ENCRYPTION_KEY, userId);
  }
}

const website = createApp(now);

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Response | Promise<Response> {
    return website.fetch(request, env, ctx);
  },

  async scheduled(controller, env): Promise<void> {
    if (controller.cron === MINUTE_CRON) {
      // One schedule for both: an account has few cron triggers on Cloudflare's free plan.
      const tenth = new Date(controller.scheduledTime).getUTCMinutes() % 10 === 0;
      const search = searchDeps(env);
      await Promise.all([
        // So /admin/system shows a schedule that stopped (docs/DESIGN.md §8c).
        beat(env.DB, HEARTBEAT.minute, now()),
        runEvaluations(env, now),
        tenth ? remindOwner(env, now()) : null,
        // Search by meaning: bring the vectors of what changed up to date (docs/DESIGN.md §4.6).
        search ? indexQueued(env.DB, search, now()) : null,
      ]);
      return;
    }
    await beat(env.DB, HEARTBEAT.daily, now());
    await moderationCleanup(env.DB, now());
    await evaluationCleanup(env.DB, now());
    await shareCleanup(env.DB, now());
    await tokenCleanup(env.DB, now());
    await env.DB.prepare('DELETE FROM audit_events WHERE at < ?')
      .bind(now() - AUDIT_RETENTION_SECONDS)
      .run();
  },
} satisfies ExportedHandler<Env>;
