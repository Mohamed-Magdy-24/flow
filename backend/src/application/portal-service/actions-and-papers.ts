import { z } from 'zod';
import type { Principal } from '../../domain/authorization.js';
import { conflict, notFound } from '../../shared/errors.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { PortalRefused, type PortalEnvironment, type PortalPaper, type PortalSearch } from '../../infrastructure/eta/portal-client.js';
import { PortalService } from './portal-service.js';

export const __PortalService_act: PortalService['act'] = async function(this: PortalService, p: Principal, id: string, uuid: string, input: PortalActionInput) {
    this.require(p);
    const row = await this.loadOwn(p, id);
    const token = await this.tokenFor(row);
    let result: { uuid: string; status: string | null };
    try {
      result = await this.client.action(row.environment, token, uuid, input.action, input.reason);
    } catch (err) {
      if (err instanceof PortalRefused && err.status === 401) {
        this.tokens.delete(id);
        result = await this.client.action(row.environment, await this.tokenFor(row), uuid, input.action, input.reason);
      } else if (err instanceof PortalRefused) {
        throw err.status === 404 ? notFound(err.message) : conflict(err.message);
      } else {
        throw err;
      }
    }
    await withTransaction(this.pool, async (tx) => {
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'portal_connection',
        entityId: id,
        action: 'portal_paper_action',
        before: null,
        after: {
          uuid,
          action: input.action,
          reason: input.reason ?? null,
          status: result.status,
          companyName: row.company_name,
          taxRegistrationNo: row.tax_registration_no,
        },
      });
    });
    return { ...result, action: input.action };
  };

export const __PortalService_papers: PortalService['papers'] = async function(this: PortalService, p: Principal, id: string, search: PortalSearch) {
    this.require(p);
    const row = await this.loadOwn(p, id);
    const token = await this.tokenFor(row);
    let result: { items: PortalPaper[]; total: number };
    try {
      result = await this.client.documents(row.environment, token, search);
    } catch (err) {
      if (err instanceof PortalRefused && err.status === 401) {
        // The cached token died early: sign in once more, then answer honestly.
        this.tokens.delete(id);
        result = await this.client.documents(row.environment, await this.tokenFor(row), search);
      } else if (err instanceof PortalRefused) {
        throw conflict(err.message);
      } else {
        throw err;
      }
    }
    await withTransaction(this.pool, async (tx) => {
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'portal_connection',
        entityId: id,
        action: 'portal_list_papers',
        before: null,
        after: { companyName: row.company_name, taxRegistrationNo: row.tax_registration_no, shown: result.items.length, total: result.total },
      });
    });
    return { ...result, companyName: row.company_name, taxRegistrationNo: row.tax_registration_no };
  };

// His section 31: the Tax Portal is signed into with a username and a password, nothing else. No location
// and no environment are asked for; the portal knows which company the account belongs to, and it is the
// account's own answer that says so.
export const portalConnectInput = z
  .object({
    username: z.string().trim().min(1).max(200),
    password: z.string().min(1).max(4000),
  })
  .strict();

export type PortalConnectInput = z.infer<typeof portalConnectInput>;

/** The portal this installation signs into. A person is not asked which one: his account is the answer. */
export const PORTAL_ENVIRONMENT: PortalEnvironment = 'production';

export const portalActionInput = z
  .object({
    action: z.enum(['accept', 'reject', 'cancel']),
    reason: z.string().trim().min(1).max(500).optional(),
  })
  .strict()
  .refine((v) => v.action === 'accept' || (v.reason !== undefined && v.reason.length > 0), {
    message: 'Rejecting or cancelling a portal paper needs a reason',
    path: ['reason'],
  });

export type PortalActionInput = z.infer<typeof portalActionInput>;

export interface PortalConnectionSummary {
  id: string;
  environment: PortalEnvironment;
  username: string;
  companyName: string | null;
  taxRegistrationNo: string | null;
  siteId: string | null;
  lastCheckedAt: string | null;
  lastError: string | null;
  createdAt: string;
}

export interface ConnectionRow {
  id: string;
  owner_user_id: string;
  site_id: string | null;
  environment: PortalEnvironment;
  username: string;
  company_name: string | null;
  tax_registration_no: string | null;
  last_checked_at: Date | null;
  last_error: string | null;
  created_at: Date;
}

// No secret_cipher here: the column is not readable by the runtime role
// (migration 121). The one reader that needs it, tokenFor, fetches it
// through flow_portal_secret_cipher under the owner's pinned context.
export const SELECT = `SELECT id, owner_user_id, site_id, environment, username,
       company_name, tax_registration_no, last_checked_at, last_error, created_at
  FROM portal_connections`;
