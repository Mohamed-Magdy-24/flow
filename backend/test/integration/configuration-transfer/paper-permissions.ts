import { describe, expect, it } from 'vitest';
import { exportConfiguration, importFile, h, tokens, count } from './setup.js';
import type { ConfigFile, ImportReport } from './setup.js';

describe('configuration paper permissions (#59)', () => {
  it('carries paper rights by email and factory code, widening only through a checker', async () => {
    const file = await exportConfiguration();
    const employee = (file.paperPermissions ?? []).filter((g) => g.email === 'employee@flow.test');
    // Seeded rights: create and print at the employee's own factory, no
    // receiving and no send route — and no ids anywhere in the section.
    expect(employee).toContainEqual({
      email: 'employee@flow.test', permission: 'papers.create', siteCode: 'BNF', counterpartSiteCode: null,
    });
    expect(employee.some((g) => g.permission === 'papers.receive')).toBe(false);
    expect(employee.some((g) => g.permission === 'papers.send')).toBe(false);
    expect(JSON.stringify(file.paperPermissions)).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/);

    const next: ConfigFile = structuredClone(file);
    next.paperPermissions = [
      ...(next.paperPermissions ?? []),
      { email: 'employee@flow.test', permission: 'papers.receive', siteCode: 'BNF', counterpartSiteCode: null },
      { email: 'employee@flow.test', permission: 'papers.send', siteCode: 'BNF', counterpartSiteCode: 'RNF' },
      { email: 'employee@flow.test', permission: 'papers.print', siteCode: 'ZZZ', counterpartSiteCode: null },
      { email: 'ghost@flow.test', permission: 'papers.create', siteCode: 'BNF', counterpartSiteCode: null },
    ];

    const preview = await importFile(next, true);
    expect(preview.status).toBe(200);
    expect(preview.body.counts.paper_permission).toMatchObject({ created: 2, updated: 0, skipped: 2 });
    expect(preview.body.warnings.some((w) => w.includes('ZZZ'))).toBe(true);
    expect(preview.body.warnings.some((w) => w.includes('ghost@flow.test'))).toBe(true);
    // The preview wrote nothing.
    expect(await count(
      `SELECT count(*)::int AS n FROM paper_permissions p JOIN users u ON u.id = p.user_id
        WHERE lower(u.email) = 'employee@flow.test' AND p.permission IN ('papers.receive', 'papers.send')`,
    )).toBe(0);

    // Granting a right widens the holder, so the import waits whole for a
    // checker; nothing lands while it waits.
    const raw = await h.value.call('POST', '/configuration/import', {
      token: tokens.cfo!, body: { file: next, dryRun: false },
    }) as unknown as { status: number; body: ImportReport & { privilegeChangeRequestId?: string } };
    expect(raw.status).toBe(202);
    expect(raw.body.status).toBe('pending');
    expect(await count(
      `SELECT count(*)::int AS n FROM paper_permissions p JOIN users u ON u.id = p.user_id
        WHERE lower(u.email) = 'employee@flow.test' AND p.permission = 'papers.receive'`,
    )).toBe(0);

    const approved = await h.value.call(
      'POST', `/privilege-changes/${raw.body.privilegeChangeRequestId}/approve`,
      { token: tokens.gm!, body: {} },
    ) as unknown as { status: number; body: { result: { counts: ImportReport['counts'] } } };
    expect(approved.status).toBe(200);
    // The applied counts are the preview counts.
    expect(approved.body.result.counts.paper_permission).toMatchObject({ created: 2, updated: 0, skipped: 2 });
    const landed = (await h.value.pool.query(
      `SELECT p.permission, s.code AS site_code, c.code AS counterpart_site_code, p.direction
         FROM paper_permissions p
         JOIN users u ON u.id = p.user_id
         JOIN sites s ON s.id = p.site_id
         LEFT JOIN sites c ON c.id = p.counterpart_site_id
        WHERE lower(u.email) = 'employee@flow.test' AND p.permission IN ('papers.receive', 'papers.send')
        ORDER BY p.permission`,
    )).rows;
    expect(landed).toEqual([
      { permission: 'papers.receive', site_code: 'BNF', counterpart_site_code: null, direction: 'site' },
      { permission: 'papers.send', site_code: 'BNF', counterpart_site_code: 'RNF', direction: 'route' },
    ]);
    // The generated access rules follow the grant, as on the access screen.
    expect(await count(
      `SELECT count(*)::int AS n FROM access_rules ar JOIN users u ON u.id = ar.subject_user_id
        WHERE lower(u.email) = 'employee@flow.test' AND ar.origin = 'generated'
          AND ar.action IN ('papers.receive', 'papers.send')`,
    )).toBe(2);
    // The change ledger recorded the new entity kind (migration 130).
    expect(await count(
      `SELECT count(*)::int AS n FROM config_transfer_changes
        WHERE entity = 'paper_permission' AND action = 'created'`,
    )).toBe(2);

    // Reading the same file again grants nothing new.
    const again = await importFile(next);
    expect(again.status).toBe(200);
    expect(again.body.counts.paper_permission).toMatchObject({ created: 0, updated: 0, skipped: 2 });

    // Additive: a file naming no paper rights leaves every right standing.
    const bare: ConfigFile = structuredClone(await exportConfiguration());
    bare.paperPermissions = [];
    const applied = await importFile(bare);
    expect(applied.status).toBe(200);
    expect(await count(
      `SELECT count(*)::int AS n FROM paper_permissions p JOIN users u ON u.id = p.user_id
        WHERE lower(u.email) = 'employee@flow.test' AND p.permission IN ('papers.receive', 'papers.send')`,
    )).toBe(2);
  });
});
