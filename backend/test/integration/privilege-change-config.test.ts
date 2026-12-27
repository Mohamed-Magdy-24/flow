/* eslint-disable @typescript-eslint/no-explicit-any -- exported file shape is read loosely */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
let cfo = '';
let gm = '';
let employee = '';

beforeAll(async () => {
  h = await startHarness();
  cfo = await h.login('cfo');
  gm = await h.login('gm');
  employee = await h.login('employee');
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const approve = (token: string, id: string) => h.call('POST', `/privilege-changes/${id}/approve`, { token, body: {} });
const exportFile = async () => {
  const r = await h.call('GET', '/configuration/export', { token: cfo });
  expect(r.status).toBe(200);
  return r.body as Record<string, any>;
};
const importFile = (token: string, file: unknown, dryRun = false) =>
  h.call('POST', '/configuration/import', { token, body: { file, dryRun } });
const employeeAccess = async () => {
  const items = (await h.call('GET', '/access/users', { token: cfo })).body.items as Record<string, any>[];
  return items.find((u) => u.id === h.ids.employee)!;
};

describe('maker-checker on configuration import', () => {
  it('re-importing the exported file is neutral and applies at once', async () => {
    const file = await exportFile();
    const preview = await importFile(cfo, file, true);
    expect(preview.status).toBe(200);
    const applied = await importFile(cfo, file);
    expect(applied.status).toBe(200);
    expect(applied.body.status).toBe('applied');
    expect(applied.body.transferId).toBeTruthy();
  });

  it('an expanding import waits whole; maker and beneficiary are barred; approval re-runs it', async () => {
    const file = await exportFile();
    const account = file.accounts.find((a: Record<string, any>) => a.email === 'employee@flow.test');
    account.roleCodes = [...account.roleCodes, 'accountant'];
    account.siteCodes = [...account.siteCodes, 'RNF'];
    const proposed = await importFile(cfo, file);
    expect(proposed.status).toBe(202);
    expect(proposed.body.status).toBe('pending');
    expect(proposed.body.transferId).toBeNull();
    expect(proposed.body.checksum).toBeTruthy();
    // Nothing applied: no role, no factory, no applied transfer for this file.
    const before = await employeeAccess();
    expect(before.roleCodes).not.toContain('accountant');
    expect(before.siteIds).toHaveLength(1);
    expect((await approve(cfo, proposed.body.privilegeChangeRequestId)).status).toBe(403);
    expect((await approve(employee, proposed.body.privilegeChangeRequestId)).status).toBe(403);

    const approved = await approve(gm, proposed.body.privilegeChangeRequestId);
    expect(approved.status).toBe(200);
    expect(approved.body.result.checksum).toBe(proposed.body.checksum);
    expect(approved.body.result.transferId).toBeTruthy();
    const after = await employeeAccess();
    expect(after.roleCodes).toContain('accountant');
    expect(after.siteIds).toHaveLength(2);
  });

  it('a beneficiary checker is barred even with the transfer right', async () => {
    const file = await exportFile();
    const gmAccount = file.accounts.find((a: Record<string, any>) => a.email === 'gm@flow.test');
    gmAccount.capabilities = [...gmAccount.capabilities, { capability: 'archive.view', effect: 'allow', siteCode: null, department: null, expiresAt: null }];
    const proposed = await importFile(cfo, file);
    expect(proposed.status).toBe(202);
    expect((await approve(gm, proposed.body.privilegeChangeRequestId)).status).toBe(403);
    const cancelled = await h.call('POST', `/privilege-changes/${proposed.body.privilegeChangeRequestId}/cancel`, { token: cfo, body: {} });
    expect(cancelled.body.status).toBe('cancelled');
    const caps = await h.pool.query(
      'SELECT 1 FROM user_capabilities WHERE user_id = $1 AND capability = $2', [h.ids.gm, 'archive.view'],
    );
    expect(caps.rows).toHaveLength(0);
  });

  it('a restrictive import lands at once; a stale expanding import conflicts', async () => {
    const file = await exportFile();
    const type = file.documentTypes.find((t: Record<string, any>) => t.enabled);
    type.enabled = false;
    const restrictive = await importFile(cfo, file);
    expect(restrictive.status).toBe(200);
    expect(restrictive.body.status).toBe('applied');
    const disabled = await h.pool.query('SELECT enabled FROM document_types WHERE code = $1', [type.code]);
    expect(disabled.rows[0].enabled).toBe(false);

    // Re-enabling is an expansion and waits.
    const widen = await exportFile();
    widen.documentTypes.find((t: Record<string, any>) => t.code === type.code).enabled = true;
    const proposed = await importFile(cfo, widen);
    expect(proposed.status).toBe(202);
    // A restrictive import in between moves the base projection.
    const move = await exportFile();
    const other = move.documentTypes.find((t: Record<string, any>) => t.enabled && t.code !== type.code);
    other.enabled = false;
    expect((await importFile(gm, move)).status).toBe(200);
    expect((await approve(gm, proposed.body.privilegeChangeRequestId)).status).toBe(409);
    const row = await h.call('GET', `/privilege-changes/${proposed.body.privilegeChangeRequestId}`, { token: gm });
    expect(row.body.status).toBe('conflict');
    const still = await h.pool.query('SELECT enabled FROM document_types WHERE code = $1', [type.code]);
    expect(still.rows[0].enabled).toBe(false);
  });
});
