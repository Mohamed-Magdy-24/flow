import { __PortalService_act as __delegate_PortalService_act, __PortalService_papers as __delegate_PortalService_papers } from './actions-and-papers.js';
import type pg from 'pg';
import { type Principal } from '../../domain/authorization.js';
import { can } from '../../domain/capabilities.js';
import { conflict, forbidden, invalid, notFound } from '../../shared/errors.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';
import type { IntegrationSecret } from '../../infrastructure/security/integration-secret.js';
import { EtaPortalClient, PortalRefused, type PortalAction, type PortalPaper, type PortalSearch } from '../../infrastructure/eta/portal-client.js';
import { SELECT } from './actions-and-papers.js';
import { PORTAL_ENVIRONMENT, type ConnectionRow, type PortalConnectionSummary, type PortalConnectInput, type PortalActionInput } from './actions-and-papers.js';

export class PortalService {
  /** Portal tokens, in memory only, until shortly before they expire. */
 readonly tokens = new Map<string, { token: string; expiresAtMs: number }>();
constructor(
     readonly pool: pg.Pool,
     readonly audit: AuditRepository,
     readonly secrets: IntegrationSecret,
     readonly client: EtaPortalClient,
  ) {}
 require(p: Principal): void {
    if (!can(p, 'documents.etaInvoice')) throw forbidden('The Portal is not open to your account');
  }
  /**
   * Signing the company's portal in, or signing it out, is administering an integration, not using one: the
   * credential is the company's, so the account that may configure integrations is the account that may
   * connect it. Whoever does it is named in the audit trail.
   */
  requireAdmin(p: Principal): void {
    if (!can(p, 'admin.integrations')) throw forbidden('Connecting the company Portal is for an account that administers integrations');
  }
 summary(row: ConnectionRow): PortalConnectionSummary {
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
async disconnect(p: Principal, id: string): Promise<void> {
    this.requireAdmin(p);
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
 async loadOwn(p: Principal, id: string): Promise<ConnectionRow> {
    const r = await this.pool.query<ConnectionRow>(`${SELECT} WHERE id = $1 AND owner_user_id = $2`, [id, p.id]);
    const row = r.rows[0];
    if (!row) throw notFound('Portal connection not found');
    return row;
  }
 async tokenFor(row: ConnectionRow): Promise<string> {
    const cached = this.tokens.get(row.id);
    if (cached && cached.expiresAtMs - 60_000 > Date.now()) return cached.token;
    const cipher = await this.pool.query<{ cipher: string | null }>(
      'SELECT flow_portal_secret_cipher($1) AS cipher', [row.id]);
    const password = this.secrets.open(cipher.rows[0]?.cipher ?? null);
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

  connect(p: Principal, input: PortalConnectInput): Promise<PortalConnectionSummary> { return __PortalService_connect.call(this, p, input); }
  act(p: Principal, id: string, uuid: string, input: PortalActionInput): Promise<{ uuid: string; status: string | null; action: PortalAction }> { return __delegate_PortalService_act.call(this, p, id, uuid, input); }
  papers(p: Principal, id: string, search: PortalSearch): Promise<{ items: PortalPaper[]; total: number; companyName: string | null; taxRegistrationNo: string | null }> { return __delegate_PortalService_papers.call(this, p, id, search); }
}


export const __PortalService_connect: PortalService['connect'] = async function(this: PortalService, p: Principal, input: PortalConnectInput) {
    this.requireAdmin(p);
    if (!this.secrets.available) {
      throw invalid('This installation has no INTEGRATION_SECRET_KEY, so a portal password cannot be stored safely', { password: 'no_key' });
    }
    let session: Awaited<ReturnType<EtaPortalClient['login']>>;
    try {
      session = await this.client.login(PORTAL_ENVIRONMENT, input.username, input.password);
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
         RETURNING id, owner_user_id, site_id, environment, username, company_name, tax_registration_no, last_checked_at, last_error, created_at`,
        [
          p.id,
          null,
          PORTAL_ENVIRONMENT,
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
          environment: PORTAL_ENVIRONMENT,
          username: input.username,
          companyName: session.company.name,
          taxRegistrationNo: session.company.taxRegistrationNumber,
        },
      });
      return saved;
    });
    this.tokens.set(row.id, { token: session.token, expiresAtMs: Date.now() + session.expiresInSeconds * 1000 });
    return this.summary(row);
  };
