import { describe, expect, it, vi } from 'vitest';
import { PortalService, portalActionInput } from '../../src/application/portal-service.js';
import { PortalRefused } from '../../src/infrastructure/eta/portal-client.js';
import { personRule } from './support/rules.js';

/**
 * Controlling a portal paper from inside Flow: only the connection owner, through their own
 * sign-in, with a reason where the portal records one, and the act on the audit trail.
 */
const owner = {
  id: 'owner-1',
  siteIds: [],
  roles: [],
  departmentId: null,
  managedDepartmentIds: [],
  rules: [personRule('owner-1', { action: 'documents.etaInvoice' })],
} as never;

function service(actionImpl: () => Promise<{ uuid: string; status: string | null }>) {
  const row = {
    id: 'conn-1',
    owner_user_id: 'owner-1',
    site_id: null,
    environment: 'production',
    username: 'portal-user',
    company_name: 'Example Co',
    tax_registration_no: '123456789',
    last_checked_at: null,
    last_error: null,
    created_at: new Date(),
  };
  const client = {
    login: vi.fn(async () => ({ token: 'tok', expiresInSeconds: 3600, company: { name: 'Example Co', taxRegistrationNumber: '123456789' } })),
    action: vi.fn(actionImpl),
  };
  const audit = { append: vi.fn(async () => undefined) };
  const tx = { query: vi.fn(async () => ({ rows: [], rowCount: 0 })), release: vi.fn() };
  const pool = {
    query: vi.fn(async (sql: string) => (sql.includes('flow_portal_secret_cipher')
      ? { rows: [{ cipher: 'sealed' }], rowCount: 1 }
      : sql.includes('FROM portal_connections') ? { rows: [row], rowCount: 1 } : { rows: [], rowCount: 0 })),
    connect: vi.fn(async () => tx),
  };
  const secrets = { available: true, seal: (v: string) => v, open: () => 'pw' };
  // The capability gate is exercised elsewhere; here the principal is given the portal right by
  // the same shape `can` reads, via a role the catalogue grants it to.
  const svc = new PortalService(pool as never, audit as never, secrets as never, client as never);
  return { svc, client, audit };
}

describe('portal paper control', () => {
  it('needs a reason to reject or cancel, not to accept', () => {
    expect(portalActionInput.safeParse({ action: 'accept' }).success).toBe(true);
    expect(portalActionInput.safeParse({ action: 'reject' }).success).toBe(false);
    expect(portalActionInput.safeParse({ action: 'cancel', reason: '  ' }).success).toBe(false);
    expect(portalActionInput.safeParse({ action: 'reject', reason: 'Wrong receiver' }).success).toBe(true);
  });

  it('acts through the owner sign-in and writes the audit row', async () => {
    const { svc, client, audit } = service(async () => ({ uuid: 'uuid-1', status: 'rejected' }));
    const result = await svc.act(owner, 'conn-1', 'uuid-1', { action: 'reject', reason: 'Wrong receiver' });
    expect(result).toEqual({ uuid: 'uuid-1', status: 'rejected', action: 'reject' });
    expect(client.action).toHaveBeenCalledWith('production', 'tok', 'uuid-1', 'reject', 'Wrong receiver');
    expect(audit.append).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ action: 'portal_paper_action', after: expect.objectContaining({ action: 'reject', reason: 'Wrong receiver' }) }),
    );
  });

  it('refuses a paper the portal does not hold for this company', async () => {
    const { svc } = service(async () => {
      throw new PortalRefused(404, 'The Tax Portal has no such paper for this company');
    });
    await expect(svc.act(owner, 'conn-1', 'uuid-1', { action: 'accept' })).rejects.toMatchObject({ httpStatus: 404 });
  });
});
