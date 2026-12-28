import type pg from 'pg';
import { z } from 'zod';
import { can } from '../domain/capabilities.js';
import type { Principal } from '../domain/authorization.js';
import {
  destinationLabel,
  type ApprovedDestination,
  type DestinationPurpose,
  type DestinationDecisionStatus,
  DestinationStatus,
} from '../domain/approved-destination.js';
import { judgeOutboundUrl } from '../domain/outbound-url.js';
import { forbidden, invalid, notFound } from '../shared/errors.js';
import { withTransaction, type Db } from '../infrastructure/db/pool.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { DestinationRow } from '../domain/approved-destination.js';

export { DestinationNotApprovedError } from '../domain/approved-destination.js';
export type { DestinationRow };

/** The registry store the service decides over; infrastructure implements it. */
export interface DestinationStore extends DestinationGate {
  list(status?: DestinationStatus, db?: Db): Promise<DestinationRow[]>;
  byId(id: string, db?: Db): Promise<DestinationRow | null>;
  setStatus(
    id: string,
    status: DestinationDecisionStatus,
    actorId: string,
    allowPrivate: boolean | undefined,
    db?: Db,
  ): Promise<DestinationRow | null>;
}

/**
 * What the rest of the backend needs from the registry: register a configured
 * address as pending when it is saved, and resolve the approved destination
 * before any call. Services depend on this port so unit tests can hand them
 * an approved destination without a database.
 */
export interface DestinationGate {
  ensurePending(url: string, purpose: DestinationPurpose, requestedByUserId: string | null, db?: Db, note?: string | null): Promise<DestinationRow>;
  requireApproved(url: string, purpose: DestinationPurpose, requestedByUserId?: string | null, db?: Db): Promise<ApprovedDestination>;
}

export const destinationRequestInput = z
  .object({
    url: z.string().url().max(2000).superRefine((value, ctx) => {
      const verdict = judgeOutboundUrl(value);
      if (!verdict.ok) ctx.addIssue({ code: z.ZodIssueCode.custom, message: verdict.reason });
    }),
    purpose: z.enum(['odata_source', 'integration_endpoint', 'automation_webhook', 'manual']).default('manual'),
    note: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

export const destinationDecisionInput = z
  .object({
    /** May this destination's name resolve inside the local network? Omit to keep the registered value. */
    allowPrivate: z.boolean().optional(),
  })
  .strict();

export type DestinationRequestInput = z.infer<typeof destinationRequestInput>;
export type DestinationDecisionInput = z.infer<typeof destinationDecisionInput>;

export interface DestinationView extends DestinationRow {
  readonly label: string;
}

const view = (row: DestinationRow): DestinationView => ({ ...row, label: destinationLabel(row) });

/**
 * The administrator's side of the registry. Approving is an
 * admin.integrations act (CFO/GM/administrator), separate from configuring
 * the source/endpoint/webhook that asked for it: a personal-link owner can
 * register a pending destination by saving their source, but only an
 * administrator turns it into outbound calls. Every decision is audited
 * with the exact scheme/host/port/base path approved.
 */
export class OutboundDestinationService implements DestinationGate {
  constructor(
    private readonly pool: pg.Pool,
    private readonly audit: AuditRepository,
    private readonly repo: DestinationStore,
  ) {}

  ensurePending(url: string, purpose: DestinationPurpose, requestedByUserId: string | null, db?: Db, note?: string | null): Promise<DestinationRow> {
    return this.repo.ensurePending(url, purpose, requestedByUserId, db, note);
  }

  requireApproved(url: string, purpose: DestinationPurpose, requestedByUserId: string | null = null, db?: Db): Promise<ApprovedDestination> {
    return this.repo.requireApproved(url, purpose, requestedByUserId, db);
  }

  private requireAdmin(p: Principal): void {
    if (!can(p, 'admin.integrations')) {
      throw forbidden('Only an integration administrator can see or decide outbound destinations');
    }
  }

  async list(p: Principal, status?: DestinationStatus): Promise<DestinationView[]> {
    this.requireAdmin(p);
    return (await this.repo.list(status)).map(view);
  }

  async request(p: Principal, input: DestinationRequestInput): Promise<DestinationView> {
    const verdict = judgeOutboundUrl(input.url);
    if (!verdict.ok) throw invalid(verdict.reason, { url: 'blocked' });
    const row = await this.repo.ensurePending(input.url, input.purpose, p.id, undefined, input.note ?? null);
    return view(row);
  }

  async approve(p: Principal, id: string, input: DestinationDecisionInput = {}): Promise<DestinationView> {
    return this.decide(p, id, 'approved', input.allowPrivate);
  }

  async revoke(p: Principal, id: string): Promise<DestinationView> {
    return this.decide(p, id, 'revoked', undefined);
  }

  private async decide(
    p: Principal,
    id: string,
    status: DestinationDecisionStatus,
    allowPrivate: boolean | undefined,
  ): Promise<DestinationView> {
    this.requireAdmin(p);
    return withTransaction(this.pool, async (tx) => {
      const before = await this.repo.byId(id, tx);
      if (!before) throw notFound('Outbound destination not found');
      // Maker-checker: the person who asked for a destination is never the person who
      // clears it. Otherwise an integration administrator can quietly widen where papers
      // and money leave the company by requesting and approving the same address alone.
      if (status === DestinationStatus.Approved && before.requestedByUserId === p.id) {
        throw forbidden('You cannot approve a destination you requested; another administrator must approve it');
      }
      const after = await this.repo.setStatus(id, status, p.id, allowPrivate, tx);
      if (!after) throw notFound('Outbound destination not found');
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'outbound_destination',
        entityId: id,
        action: status === DestinationStatus.Approved ? 'approve_destination' : 'revoke_destination',
        before: { status: before.status, allowPrivate: before.allowPrivate, label: destinationLabel(before) },
        after: {
          status: after.status,
          allowPrivate: after.allowPrivate,
          label: destinationLabel(after),
          purpose: after.purpose,
          requestedByUserId: after.requestedByUserId,
        },
      });
      return view(after);
    });
  }
}
