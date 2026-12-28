import { __IntegrationDispatchService_applyMapping as __delegate_IntegrationDispatchService_applyMapping } from './mapping-application.js';
import { __IntegrationDispatchService_dispatchDue as __delegate_IntegrationDispatchService_dispatchDue } from './due-dispatch.js';
import { __IntegrationDispatchService_receiveWebhook as __delegate_IntegrationDispatchService_receiveWebhook, __IntegrationDispatchService_send as __delegate_IntegrationDispatchService_send } from './webhook-receipt-and-send.js';
import { __IntegrationDispatchService_enqueue as __delegate_IntegrationDispatchService_enqueue, __IntegrationDispatchService_calls as __delegate_IntegrationDispatchService_calls } from './enqueue-and-call-log.js';
import { automationBody, maySeeAmount, visibleFieldKeys } from '../../domain/rules/fields.js';
import { conflict, forbidden, invalid, notFound } from '../../shared/errors.js';
import { type Principal } from '../../domain/authorization.js';
import { mayUseBoundConnection, paperMatchesConnection } from '../../domain/factory-binding.js';
import { IntegrationCore, type CallRecord } from '../integration-core.js';
import type { WebhookReceiptStatus } from '../../domain/webhook-receipt.js';

export class IntegrationDispatchService extends IntegrationCore {
  // ---------------------------------------------------------------- inbound

  /**
   * An inbound call. The token in the URL identifies the connection; the payload's idempotency field
   * means the same event twice never makes two papers. What the payload becomes is the mapping, so no
   * integration shape is written in the source.
   */
async applyInbound(map: {[key: string]: unknown}, body: {[key: string]: unknown}, integrationId: string): Promise<string | null> {
    return this.applyMapping(map, body, '', integrationId, null);
  }
 async automationPayload(documentId: string, actor: Principal, payload: {[key: string]: unknown}): Promise<{[key: string]: unknown}> {
    const r = await this.pool.query('SELECT site_id, doc_type_id, department_id, status, creator_id, amount, current_step FROM documents WHERE id = $1', [documentId]);
    const row = r.rows[0];
    if (!row) return payload;
    const scope = {
      siteId: row.site_id as string,
      departmentId: (row.department_id as string | null) ?? null,
      documentTypeId: row.doc_type_id as string,
      paperId: documentId,
      paper: {
        id: documentId,
        siteId: row.site_id as string,
        departmentId: (row.department_id as string | null) ?? null,
        documentTypeId: row.doc_type_id as string,
        status: row.status as string,
        creatorId: row.creator_id as string,
        amount: row.amount === null || row.amount === undefined ? null : Number(row.amount),
        stepNo: (row.current_step as number | null) ?? null,
      },
    };
    const keys = new Set<string>(Object.keys((payload.fields as {[key: string]: unknown} | undefined) ?? {}));
    const nested = (payload.document as { payload?: {[key: string]: unknown} } | undefined)?.payload;
    for (const key of Object.keys(nested ?? {})) keys.add(key);
    return automationBody(payload, { visibleFields: visibleFieldKeys(actor, scope, [...keys]), amountVisible: maySeeAmount(actor, scope) });
  }
async replay(p: Principal, callId: string): Promise<void> {
    const r = await this.pool.query(`SELECT id, direction, state, document_id, integration_id, owner_user_id FROM integration_calls WHERE id = $1`, [callId]);
    if (r.rowCount === 0) throw notFound('Call not found');
    if (r.rows[0].direction !== 'outbound') throw invalid('Only an outbound call can be replayed', { direction: 'inbound' });
    // Replaying a delivered call would send the same paper twice; a pending
    // one is already queued. Only a stopped call goes back in the queue.
    if (!['dead', 'failed'].includes(r.rows[0].state as string)) {
      throw conflict('Only a stopped call can be replayed', { state: r.rows[0].state as string });
    }
    const connection = r.rows[0].integration_id ? await this.loadConnection(r.rows[0].integration_id as string) : null;
    if (connection && connection.owner_user_id !== p.id) throw forbidden('Only the person whose connection carried this call can replay it');
    if (connection?.revoked_at) throw conflict('This connection is revoked', { reason: connection.revoked_reason ?? 'revoked' });
    if (connection?.site_id) {
      if (!mayUseBoundConnection(p, connection.site_id)) throw forbidden('This connection belongs to a factory outside your access');
      this.requireOwnAccountRight(p, connection.site_id);
      if (r.rows[0].document_id) {
        const paper = await this.pool.query('SELECT site_id FROM documents WHERE id = $1', [r.rows[0].document_id]);
        if (!paperMatchesConnection(connection.site_id, (paper.rows[0]?.site_id as string | null) ?? null)) {
          throw invalid('This connection is bound to one factory and cannot send a paper of another factory', { siteId: 'factory_mismatch' });
        }
      }
    }
    await this.pool.query(`UPDATE integration_calls SET state = 'pending', attempt = 1, next_attempt_at = now(), error = NULL, updated_at = now() WHERE id = $1`, [callId]);
    await this.audit.append(this.pool, { actorId: p.id, entity: 'integration_call', entityId: callId, action: 'replay', before: null, after: { state: 'pending' } });
  }

  applyMapping(map: {[key: string]: unknown}, body: {[key: string]: unknown}, tokenId: string, integrationId: string, callId?: string | null): Promise<string | null> { return __delegate_IntegrationDispatchService_applyMapping.call(this, map, body, tokenId, integrationId, callId); }
  dispatchDue(limit?: number): Promise<{ sent: number; failed: number; dead: number; held: number; stopped: number }> { return __delegate_IntegrationDispatchService_dispatchDue.call(this, limit); }
  receiveWebhook(token: string, payload: unknown, headers: {[key: string]: string}): Promise<{ status: WebhookReceiptStatus; callId: string }> { return __delegate_IntegrationDispatchService_receiveWebhook.call(this, token, payload, headers); }
  send(p: Principal, integrationId: string, paper: { id: string; number?: string | null; typeId?: string | null; status?: string | null; siteId?: string | null; amount?: string | null; currency?: string | null; summary?: string | null }): Promise<{ queued: number }> { return __delegate_IntegrationDispatchService_send.call(this, p, integrationId, paper); }
  enqueue(event: string, integrationId: string | null, documentId: string | null, payload: {[key: string]: unknown}, nodeId?: string | null, actor?: Principal): Promise<number> { return __delegate_IntegrationDispatchService_enqueue.call(this, event, integrationId, documentId, payload, nodeId, actor); }
  calls(p: Principal, filter: { direction?: string; state?: string; integrationId?: string; documentId?: string; limit?: number }): Promise<CallRecord[]> { return __delegate_IntegrationDispatchService_calls.call(this, p, filter); }
}

