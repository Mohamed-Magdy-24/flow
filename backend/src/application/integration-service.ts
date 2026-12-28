import type pg from 'pg';
import type { ReferenceService } from './reference-service.js';
import type { IntegrationTransport } from './ports.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { DocumentRepository } from '../infrastructure/repositories/document-repository.js';
import type { RoleRepository } from '../infrastructure/repositories/role-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';
import type { IntegrationSecret } from '../infrastructure/security/integration-secret.js';
import type { Principal } from '../domain/authorization.js';
import type { WebhookReceiptStatus } from '../domain/webhook-receipt.js';
import type {
  CallRecord,
  ConnectionSummary,
  EndpointInput,
  IntegrationInput,
  MappingInput,
  RevokeReason,
  ShareInput,
  ShareRecord,
} from './integration-core.js';
import { IntegrationConnectionService } from './integration-connection-service.js';
import type { DestinationGate } from './outbound-destination-service.js';
import { IntegrationDispatchService } from './integration-dispatch-service.js';

export {
  CALL_STOPPED_BY_REVOKED_CONNECTION,
  CALL_STOPPED_BY_REVOKED_SHARE,
  INTEGRATION_MAX_ATTEMPTS,
  REVOKE_REASONS,
  endpointInput,
  integrationInput,
  mappingInput,
  revokeConnectionInTx,
  revokeConnectionsOwnedBy,
  shareInput,
  type CallRecord,
  type ConnectionSummary,
  type EndpointInput,
  type IntegrationInput,
  type MappingInput,
  type RevokeReason,
  type ShareInput,
  type ShareRecord,
} from './integration-core.js';
export { renderTemplate } from './integration-dispatch-service.js';

/**
 * Entry point only: configuring connections lives in IntegrationConnectionService and running
 * their calls in IntegrationDispatchService, over the shared IntegrationCore. The public surface
 * is unchanged; collaborators arrive from the composition root.
 */
export class IntegrationService {
  private readonly connections: IntegrationConnectionService;
  private readonly dispatch: IntegrationDispatchService;

  constructor(
    pool: pg.Pool,
    audit: AuditRepository,
    secrets: IntegrationSecret,
    transport: IntegrationTransport,
    roles: RoleRepository,
    users: UserRepository,
    docs: DocumentRepository,
    references: ReferenceService | undefined,
    installationCurrency: string,
    destinations: DestinationGate,
  ) {
    this.connections = new IntegrationConnectionService(pool, audit, secrets, transport, roles, users, docs, references, installationCurrency, destinations);
    this.dispatch = new IntegrationDispatchService(pool, audit, secrets, transport, roles, users, docs, references, installationCurrency, destinations);
  }

  async assertOwnerOf(p: Principal, integrationId: string): Promise<{ siteId: string | null }> {
    return this.connections.assertOwnerOf(p, integrationId);
  }

  async assertUsable(p: Principal, integrationId: string): Promise<{ ownerId: string | null; mine: boolean; shareId: string | null; siteId: string | null }> {
    return this.connections.assertUsable(p, integrationId);
  }

  async usable(p: Principal): Promise<ConnectionSummary[]> {
    return this.connections.usable(p);
  }

  async sendable(p: Principal): Promise<ConnectionSummary[]> {
    return this.connections.sendable(p);
  }

  async summaryFor(p: Principal): Promise<{ canConnect: boolean; usable: number; sendable: number; sealingAvailable: boolean }> {
    return this.connections.summaryFor(p);
  }

  async list(p: Principal): Promise<ConnectionSummary[]> {
    return this.connections.list(p);
  }

  async create(p: Principal, input: IntegrationInput): Promise<{ id: string }> {
    return this.connections.create(p, input);
  }

  async update(p: Principal, id: string, input: Partial<IntegrationInput>): Promise<void> {
    return this.connections.update(p, id, input);
  }

  async detail(p: Principal, id: string) {
    return this.connections.detail(p, id);
  }

  async addEndpoint(p: Principal, integrationId: string, input: EndpointInput): Promise<{ id: string; destination: { id: string; status: string } | null }> {
    return this.connections.addEndpoint(p, integrationId, input);
  }

  async issueToken(p: Principal, integrationId: string, label: string): Promise<{ token: string }> {
    return this.connections.issueToken(p, integrationId, label);
  }

  async revokeToken(p: Principal, integrationId: string, tokenId: string): Promise<void> {
    return this.connections.revokeToken(p, integrationId, tokenId);
  }

  async addMapping(p: Principal, integrationId: string, input: MappingInput): Promise<{ id: string }> {
    return this.connections.addMapping(p, integrationId, input);
  }

  async deleteMapping(p: Principal, integrationId: string, mappingId: string): Promise<void> {
    return this.connections.deleteMapping(p, integrationId, mappingId);
  }

  async shares(p: Principal, integrationId: string): Promise<ShareRecord[]> {
    return this.connections.shares(p, integrationId);
  }

  async share(p: Principal, integrationId: string, input: ShareInput): Promise<{ id: string }> {
    return this.connections.share(p, integrationId, input);
  }

  async revokeShare(p: Principal, integrationId: string, shareId: string): Promise<{ stopped: number }> {
    return this.connections.revokeShare(p, integrationId, shareId);
  }

  async test(p: Principal, integrationId: string): Promise<{ ok: boolean; status: number | null; latencyMs: number; error: string | null }> {
    return this.connections.test(p, integrationId);
  }

  async revoke(p: Principal, integrationId: string, reason?: RevokeReason): Promise<{ stopped: number }> {
    return this.connections.revoke(p, integrationId, reason);
  }

  async receiveWebhook(token: string, payload: unknown, headers: {[key: string]: string}): Promise<{ status: WebhookReceiptStatus; callId: string }> {
    return this.dispatch.receiveWebhook(token, payload, headers);
  }

  async applyInbound(map: {[key: string]: unknown}, body: {[key: string]: unknown}, integrationId: string): Promise<string | null> {
    return this.dispatch.applyInbound(map, body, integrationId);
  }

  async enqueue(
    event: string,
    integrationId: string | null,
    documentId: string | null,
    payload: {[key: string]: unknown},
    nodeId?: string | null,
    actor?: Principal,
  ): Promise<number> {
    return this.dispatch.enqueue(event, integrationId, documentId, payload, nodeId, actor);
  }

  async send(
    p: Principal,
    integrationId: string,
    paper: { id: string; number?: string | null; typeId?: string | null; status?: string | null; siteId?: string | null; amount?: string | null; currency?: string | null; summary?: string | null },
  ): Promise<{ queued: number }> {
    return this.dispatch.send(p, integrationId, paper);
  }

  async dispatchDue(limit = 20): Promise<{ sent: number; failed: number; dead: number; held: number; stopped: number }> {
    return this.dispatch.dispatchDue(limit);
  }

  async replay(p: Principal, callId: string): Promise<void> {
    return this.dispatch.replay(p, callId);
  }

  async calls(p: Principal, filter: { direction?: string; state?: string; integrationId?: string; documentId?: string; limit?: number }): Promise<CallRecord[]> {
    return this.dispatch.calls(p, filter);
  }
}
