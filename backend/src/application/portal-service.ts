import type pg from 'pg';
import { z } from 'zod';
import type { Principal } from '../domain/authorization.js';
import { can } from '../domain/capabilities.js';
import { conflict, forbidden, invalid, notFound } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { IntegrationSecret } from '../infrastructure/security/integration-secret.js';
import {
  EtaPortalClient,
  PortalRefused,
  type PortalAction,
  type PortalEnvironment,
  type PortalPaper,
  type PortalSearch,
} from '../infrastructure/eta/portal-client.js';

/**
 * The Portal screen's backend: a person's own Tax Portal sign-in, kept sealed
 * per person and company, and the company's papers read through it.
 *
 * The rules mirror the connections rule (docs/CONNECTIONS.md): the connection
 * belongs to the person who signed in, nobody else reads through it — an
 * administrator included — the password is sealed and never returned, and
 * every use (connect, list, open the PDF, disconnect) is audit-logged. The
 * portal decides which papers the company sees; Flow stores none of them.
 *
 * Built against the contract in infrastructure/eta/portal-client.ts, which a
 * mock implements in tests. It has never been called on the real portal:
 * that is the live test in docs/INTEGRATIONS_LIVE_TEST.md, and the screen
 * says so until it passes.
 */

export const portalConnectInput = z
  .object({
    username: z.string().trim().min(1).max(200),
    password: z.string().min(1).max(4000),
    environment: z.enum(['preproduction', 'production']).default('production'),
    siteId: z.string().uuid().nullable().optional(),
  })
  .strict();

export type PortalConnectInput = z.infer<typeof portalConnectInput>;

/** Controlling a portal paper from inside Flow. Rejecting or cancelling needs the reason. */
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

interface ConnectionRow {
  id: string;
  owner_user_id: string;
  site_id: string | null;
  environment: PortalEnvironment;
  username: string;
  secret_cipher: string;
  company_name: string | null;
  tax_registration_no: string | null;
  last_checked_at: Date | null;
  last_error: string | null;
  created_at: Date;
}

const SELECT = `SELECT id, owner_user_id, site_id, environment, username, secret_cipher,
       company_name, tax_registration_no, last_checked_at, last_error, created_at
  FROM portal_connections`;

export class PortalService {
  /** Portal tokens, in memory only, until shortly before they expire. */
  private readonly tokens = new Map<string, { token: string; expiresAtMs: number }>();

  constructor(
    private readonly pool: pg.Pool,
    private readonly audit: AuditRepository,
    private readonly secrets: IntegrationSecret,
    private readonly client: EtaPortalClient,
  ) {}

  private require(p: Principal): void {
    if (!can(p, 'documents.etaInvoice')) throw forbidden('The Portal is not open to your account');
  }

  private summary(row: ConnectionRow): PortalConnectionSummary {
    return {
      id: row.id,
      environment: row.environment,
      username: row.username,
      companyName: row.company_name,
      taxRegistrationNo: row.tax_registration_no,
      siteId: row.site_id,
      lastCheckedAt: row.last_checked_at ? row.last_checked_at.toISOString() : null,
      lastError: row.last_error,
      createdAt: row.created_at.toISOString(),
    };
  }

  async list(p: Principal): Promise<PortalConnectionSummary[]> {
    this.require(p);
    const r = await this.pool.query<ConnectionRow>(`${SELECT} WHERE owner_user_id = $1 ORDER BY created_at`, [p.id]);
    return r.rows.map((row) => this.summary(row));
  }

  /**
   * Signs in first, stores second: a password the portal refuses is never
   * kept. Reconnecting the same company with the same user updates the row.
   */
  async connect(p: Principal, input: PortalConnectInput): Promise<PortalConnectionSummary> {
    this.require(p);
    if (!this.secrets.available) {
      throw invalid('This installation has no INTEGRATION_SECRET_KEY, so a portal password cannot be stored safely', { password: 'no_key' });
    }
    if (input.siteId && !p.siteIds.includes(input.siteId) && !can(p, 'visibility.otherFactories')) {
      throw forbidden('That factory is not yours to connect for');
    }
    let session: Awaited<ReturnType<EtaPortalClient['login']>>;
    try {
      session = await this.client.login(input.environment, input.username, input.password);
    } catch (err) {
      if (err instanceof PortalRefused) throw invalid(err.message, { username: 'refused' });
      throw err;
    }
    const row = await withTransaction(this.pool, async (tx) => {
      const r = await tx.query<ConnectionRow>(
        `INSERT INTO portal_connections (owner_user_id, site_id, environment, username, secret_cipher, company_name, tax_registration_no, last_checked_at, last_error)
         VALUES ($1,$2,$3,$4,$5,$6,$7,now(),NULL)
         ON CONFLICT (owner_user_id, environment, COALESCE(tax_registration_no, ''), lower(username))
         DO UPDATE SET secret_cipher = EXCLUDED.secret_cipher, site_id = EXCLUDED.site_id,
                       company_name = EXCLUDED.company_name, last_checked_at = now(), last_error = NULL, updated_at = now()
         RETURNING id, owner_user_id, site_id, environment, username, secret_cipher, company_name, tax_registration_no, last_checked_at, last_error, created_at`,
        [
          p.id,
          input.siteId ?? null,
          input.environment,
          input.username,
          this.secrets.seal(input.password),
          session.company.name,
          session.company.taxRegistrationNumber,
        ],
      );
      const saved = r.rows[0] as ConnectionRow;
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'portal_connection',
        entityId: saved.id,
        action: 'portal_connect',
        before: null,
        after: {
          environment: input.environment,
          username: input.username,
          companyName: session.company.name,
          taxRegistrationNo: session.company.taxRegistrationNumber,
          siteId: input.siteId ?? null,
        },
      });
      return saved;
    });
    this.tokens.set(row.id, { token: session.token, expiresAtMs: Date.now() + session.expiresInSeconds * 1000 });
    return this.summary(row);
  }

  async disconnect(p: Principal, id: string): Promise<void> {
    this.require(p);
    const row = await this.loadOwn(p, id);
    this.tokens.delete(id);
    await withTransaction(this.pool, async (tx) => {
      await tx.query('DELETE FROM portal_connections WHERE id = $1 AND owner_user_id = $2', [id, p.id]);
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'portal_connection',
        entityId: id,
        action: 'portal_disconnect',
        before: { username: row.username, companyName: row.company_name, environment: row.environment },
        after: null,
      });
    });
  }

  /** Only the owner reads through a portal connection. Anybody else gets "not found", not a hint. */
  private async loadOwn(p: Principal, id: string): Promise<ConnectionRow> {
    const r = await this.pool.query<ConnectionRow>(`${SELECT} WHERE id = $1 AND owner_user_id = $2`, [id, p.id]);
    const row = r.rows[0];
    if (!row) throw notFound('Portal connection not found');
    return row;
  }

  private async tokenFor(row: ConnectionRow): Promise<string> {
    const cached = this.tokens.get(row.id);
    if (cached && cached.expiresAtMs - 60_000 > Date.now()) return cached.token;
    const password = this.secrets.open(row.secret_cipher);
    if (!password) throw conflict('The stored portal password could not be opened; sign in again');
    try {
      const session = await this.client.login(row.environment, row.username, password);
      this.tokens.set(row.id, { token: session.token, expiresAtMs: Date.now() + session.expiresInSeconds * 1000 });
      await this.pool.query(
        'UPDATE portal_connections SET last_checked_at = now(), last_error = NULL, company_name = COALESCE($2, company_name), tax_registration_no = COALESCE($3, tax_registration_no), updated_at = now() WHERE id = $1',
        [row.id, session.company.name, session.company.taxRegistrationNumber],
      );
      return session.token;
    } catch (err) {
      const message = err instanceof PortalRefused ? err.message : 'The Tax Portal sign-in failed';
      await this.pool.query('UPDATE portal_connections SET last_checked_at = now(), last_error = $2, updated_at = now() WHERE id = $1', [row.id, message]);
      throw conflict(message);
    }
  }

  async papers(
    p: Principal,
    id: string,
    search: PortalSearch,
  ): Promise<{ items: PortalPaper[]; total: number; companyName: string | null; taxRegistrationNo: string | null }> {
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
  }

  /** The paper's PDF, audit-logged: opening, downloading and printing all pass through here. */
  async paperPdf(p: Principal, id: string, uuid: string): Promise<{ bytes: Buffer; fileName: string }> {
    this.require(p);
    const row = await this.loadOwn(p, id);
    const token = await this.tokenFor(row);
    let bytes: Buffer;
    try {
      bytes = await this.client.pdf(row.environment, token, uuid);
    } catch (err) {
      if (err instanceof PortalRefused && err.status === 401) {
        this.tokens.delete(id);
        bytes = await this.client.pdf(row.environment, await this.tokenFor(row), uuid);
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
        action: 'portal_open_pdf',
        before: null,
        after: { uuid, companyName: row.company_name, taxRegistrationNo: row.tax_registration_no, bytes: bytes.length },
      });
    });
    return { bytes, fileName: `eta-${uuid}.pdf` };
  }

  /**
   * The other direction: the owner controls a portal paper from inside Flow — accept, reject with
   * a reason, or cancel with a reason — through their own sign-in, never anybody else's. The
   * portal's answer is returned as it stands and the act is audit-logged with the paper, the
   * action and the reason, so Flow and the portal never disagree about who did what.
   */
  async act(p: Principal, id: string, uuid: string, input: PortalActionInput): Promise<{ uuid: string; status: string | null; action: PortalAction }> {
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
  }
}
