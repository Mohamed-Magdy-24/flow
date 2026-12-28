import { type AutomationReason } from '../../domain/automation-policy.js';
import { actionConfigSchema } from '../../domain/automation-definition.js';
import { droppedTemplateKeys, renderJson, renderText, type AutomationContext } from '../../domain/automation-condition.js';
import type { RunRow, StepRow } from '../../infrastructure/repositories/automation-repository.js';
import { pinnedRequest } from '../../shared/pinned-outbound.js';
import { StepFailure, messageOf } from '../automation-engine-core.js';
import { AutomationActionHandlers } from './automation-action-handlers.js';
import { openWebhookHeaders, openWebhookSecret } from '../automation-service/webhook-secrets.js';
import { HeadersUnsealableError } from '../../domain/sealed-headers.js';

export const __AutomationActionHandlers_callWebhook: AutomationActionHandlers['callWebhook'] = async function(this: AutomationActionHandlers, args: { run: RunRow; step: StepRow; context: AutomationContext }, config: Extract<ReturnType<typeof actionConfigSchema.parse>, { action: 'webhook' }>) {
    const url = renderText(config.url, args.context);
    const body = renderJson(config.body, args.context);
    // What the body did not carry, by name: a hidden field makes a smaller body, and a smaller body has
    // to say what it left out or an outside system receives an order with no amount and no complaint.
    const droppedFields = droppedTemplateKeys(config.body, args.context);
    // Fail-closed accessors: a stored secret/header map that does not open
    // under this installation key refuses the call instead of sending it
    // unauthenticated or with masked values as literal credentials.
    let configured: {[key: string]: string};
    let secret: string | null;
    try {
      configured = openWebhookHeaders(this.deps.secrets, config);
      secret = openWebhookSecret(this.deps.secrets, config.secret ?? null);
    } catch (err) {
      if (err instanceof HeadersUnsealableError) {
        throw new StepFailure('definition_invalid', false, 'the stored webhook credentials cannot be opened with this installation key; re-enter them on the workflow');
      }
      throw err;
    }
    const headers: {[key: string]: string} = { 'content-type': 'application/json', ...configured, 'idempotency-key': args.step.idempotencyKey };
    if (secret) headers.authorization = `Bearer ${secret}`;
    const timeoutMs = config.timeoutMs ?? this.deps.config.httpTimeoutMs;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const startedAt = this.now();
    try {
      // The rendered URL must sit inside an approved registry destination;
      // pending/revoked/unregistered means zero outbound (an unregistered
      // address is registered pending for the approver, then refused).
      const destination = await this.deps.destinations.requireApproved(url, 'automation_webhook');
      const pinned = await pinnedRequest(url, { destination, method: config.method, headers, body: JSON.stringify(body), signal: controller.signal, ...(this.deps.fetchImpl ? { fetchImpl: this.deps.fetchImpl } : {}) });
      const response = { ok: pinned.ok, status: pinned.status };
      const text = pinned.text;
      const durationMs = this.now().getTime() - startedAt.getTime();
      await this.repo.recordAttempt(this.pool, {
        stepId: args.step.id,
        outcome: response.ok ? 'succeeded' : response.status >= 500 ? 'failed' : 'refused',
        request: { method: config.method, url, body },
        droppedFields,
        responseStatus: response.status,
        responseBody: text,
        error: response.ok ? null : `HTTP ${response.status}`,
        reasonCode: response.ok ? null : 'outbound_http_error',
        startedAt,
        durationMs,
      });
      if (!response.ok) throw new StepFailure('outbound_http_error', response.status >= 500, `HTTP ${response.status}: ${text.slice(0, 300)}`);
      return { kind: 'continue', output: { status: response.status, url } };
    } catch (err) {
      if (err instanceof StepFailure) throw err;
      const timedOut = controller.signal.aborted;
      const reasonCode: AutomationReason = timedOut ? 'outbound_timeout' : 'outbound_network_error';
      const durationMs = this.now().getTime() - startedAt.getTime();
      await this.repo.recordAttempt(this.pool, {
        stepId: args.step.id,
        outcome: timedOut ? 'timeout' : 'failed',
        request: { method: config.method, url, body },
        droppedFields,
        responseStatus: null,
        responseBody: null,
        error: messageOf(err),
        reasonCode,
        startedAt,
        durationMs,
      });
      throw new StepFailure(reasonCode, true, messageOf(err));
    } finally {
      clearTimeout(timer);
    }
  };
