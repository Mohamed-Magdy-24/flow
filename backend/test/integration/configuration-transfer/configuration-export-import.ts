import { describe, expect, it } from 'vitest';
import { exportConfiguration, totals, importFile, h, tokens, statusListFor, count } from './setup.js';
import type { ConfigFile } from './setup.js';

describe('configuration export and import', () => {
it('writes the whole configuration as one file with no ids, no passwords and no documents', async () => {
    const file = await exportConfiguration();
    expect(file.format).toBe('flow.configuration');
    expect(file.version).toBe(1);
    expect(file.factories.map((f) => f.code).sort()).toEqual(['BNF', 'RNF']);
    expect(file.documentTypes.map((t) => t.code).sort()).toEqual(['CDV', 'PCV', 'PR']);
    expect(file.accounts.length).toBeGreaterThan(0);
    // A document type carries its own fields and status list, and names its cycle rather than copying it.
    const pr = file.documentTypes.find((t) => t.code === 'PR')!;
    expect(pr.cycleCode).toBeTruthy();
    expect(pr.statuses.length).toBeGreaterThan(0);
    expect(file.cycles.some((c) => c.code === pr.cycleCode)).toBe(true);
    // No account carries anything that would let someone sign in.
    expect(JSON.stringify(file)).not.toMatch(/password_hash|passwordHash|accessToken|refresh/i);
  });
it('reads the file it wrote back without duplicating or losing anything', async () => {
    const file = await exportConfiguration();
    const before = await totals();

    const preview = await importFile(file, true);
    expect(preview.status).toBe(200);
    for (const entity of ['factory', 'department', 'cycle', 'document_type', 'account', 'access', 'budget']) {
      expect(preview.body.counts[entity]).toEqual({ created: 0, updated: 0, unchanged: preview.body.counts[entity]!.unchanged, skipped: 0 });
    }

    const applied = await importFile(file);
    expect(applied.status).toBe(200);
    expect(applied.body.dryRun).toBe(false);
    expect(applied.body.counts.document_type!.created).toBe(0);
    expect(applied.body.counts.document_type!.updated).toBe(0);
    expect(applied.body.counts.account!.created).toBe(0);
    expect(applied.body.counts.factory!.unchanged).toBe(2);

    const after = await totals();
    expect(after).toEqual(before);

    const history = await h.value.call('GET', '/configuration/transfers', { token: tokens.cfo! });
    const items = (history.body as { items: { kind: string; status: string; checksum: string }[] }).items;
    expect(items.some((x) => x.kind === 'export')).toBe(true);
    expect(items.some((x) => x.kind === 'import' && x.status === 'applied')).toBe(true);
    // A dry run that would change nothing leaves no row behind: it is not a transfer.
    expect(items.some((x) => x.status === 'preview')).toBe(false);
    expect(preview.body.transferId).toBeNull();
    expect(items.every((x) => /^[0-9a-f]{64}$/.test(x.checksum))).toBe(true);
  });
it('creates what a file brings in, previews it first, and leaves what the file does not mention alone', async () => {
    const file = await exportConfiguration();
    const next: ConfigFile = structuredClone(file);
    next.factories.push({ code: 'ALX', nameEn: 'Alexandria plant', nameAr: 'مصنع الإسكندرية', address: 'Alexandria', active: true });
    next.departments.push({ siteCode: 'ALX', nameEn: 'Logistics', nameAr: 'اللوجستيات' });
    next.cycles.push({
      code: 'LOG_3',
      name: 'Logistics approvals',
      terminalState: 'APPROVED',
      steps: [
        { stepNo: 1, roleCode: 'dept_manager', resolver: 'creator_department_manager', actionKind: 'approve', returnTo: 'creator', requiresSignature: false },
        { stepNo: 2, roleCode: 'factory_manager', resolver: 'creator_factory_manager', actionKind: 'approve', returnTo: 'creator', requiresSignature: false },
        { stepNo: 3, roleCode: 'cfo', resolver: 'fixed_role', actionKind: 'approve', returnTo: 'creator', requiresSignature: true },
      ],
    });
    next.documentTypes.push({
      code: 'TRQ',
      nameEn: 'Transport request',
      nameAr: 'طلب نقل',
      numberingPrefix: 'TRQ',
      cycleCode: 'LOG_3',
      enabled: true,
      creatorRoles: ['standard_user'],
      minAttachments: 0,
      requiresSignature: false,
      allowSelfPayment: false,
      formSchema: { amountRequired: true, fields: [{ key: 'route', type: 'text', required: true, labelKey: 'route', labelEn: 'Route', labelAr: 'المسار' }] },
      statuses: statusListFor(3),
    });
    next.accounts.push({
      email: 'new.user@flow.local',
      fullName: 'New User',
      locale: 'ar',
      department: { siteCode: 'ALX', nameEn: 'Logistics' },
      siteCodes: ['ALX'],
      roleCodes: ['standard_user'],
      typeCodes: ['TRQ'],
      // A real per-person grant. Creating a document cannot be granted without naming its type, so a
      // wildcard create belongs to no file this importer will accept.
      capabilities: [{ capability: 'documents.editAfterSubmit', effect: 'allow', siteCode: null, department: null, expiresAt: null }],
    });
    next.budgets.push({ siteCode: 'ALX', departmentNameEn: 'Logistics', typeCode: 'TRQ', fiscalYear: 2026, allocated: 50000, currency: 'EGP' });

    const before = await totals();
    const preview = await importFile(next, true);
    expect(preview.status).toBe(200);
    expect(preview.body.counts.factory!.created).toBe(1);
    expect(preview.body.counts.department!.created).toBe(1);
    expect(preview.body.counts.cycle!.created).toBe(1);
    expect(preview.body.counts.document_type!.created).toBe(1);
    expect(preview.body.counts.account!.created).toBe(1);
    expect(preview.body.counts.budget!.created).toBe(1);
    expect(preview.body.accountsNeedingPassword).toEqual(['new.user@flow.local']);
    // A dry run that would change something is worth remembering, so the history can show it later.
    expect(preview.body.transferId).toEqual(expect.any(String));
    // A dry run writes nothing at all.
    expect(await totals()).toEqual(before);

    const applied = await importFile(next);
    expect(applied.status).toBe(200);
    expect(applied.body.counts.factory!.created).toBe(1);
    expect(applied.body.counts.access!.created).toBeGreaterThanOrEqual(3);
    expect(applied.body.counts.budget!.created).toBe(1);

    const after = await totals();
    expect(after.sites).toBe(before.sites + 1);
    expect(after.departments).toBe(before.departments + 1);
    expect(after.types).toBe(before.types + 1);
    expect(after.users).toBe(before.users + 1);
    expect(after.budgets).toBe(before.budgets + 1);

    const created = (await h.value.pool.query(`SELECT id, status, locale FROM users WHERE lower(email) = 'new.user@flow.local'`)).rows[0];
    // No password travels in a file, so the account is created disabled until an administrator sets one.
    expect(created.status).toBe('disabled');
    expect(created.locale).toBe('ar');
    const trq = (await h.value.pool.query(`SELECT id, enabled FROM document_types WHERE code = 'TRQ'`)).rows[0];
    expect(trq.enabled).toBe(true);
    expect(await count('SELECT count(*)::int AS n FROM document_type_statuses WHERE doc_type_id = $1', [trq.id])).toBe(10);
    expect(await count('SELECT count(*)::int AS n FROM user_type_grants WHERE user_id = $1', [created.id])).toBe(1);
    expect(await count('SELECT count(*)::int AS n FROM user_capabilities WHERE user_id = $1', [created.id])).toBe(1);
    const budget = (await h.value.pool.query(`SELECT allocated FROM department_budgets WHERE doc_type_id = $1 AND fiscal_year = 2026`, [trq.id])).rows[0];
    expect(Number(budget.allocated)).toBe(50000);

    // Reading the same file again changes nothing and adds nothing.
    const again = await importFile(next);
    expect(again.status).toBe(200);
    expect(again.body.counts.factory!.created).toBe(0);
    expect(again.body.counts.account!.created).toBe(0);
    expect(again.body.counts.document_type!.created).toBe(0);
    expect(again.body.counts.budget!.created).toBe(0);
    expect(again.body.counts.budget!.unchanged).toBe(1);
    expect(await totals()).toEqual(after);

    // Everything the file did not mention is still exactly as it was.
    expect(await count(`SELECT count(*)::int AS n FROM document_types WHERE code = 'PR'`)).toBe(1);
    expect(await count(`SELECT count(*)::int AS n FROM users WHERE lower(email) = 'employee@flow.test'`)).toBe(1);
  });

it('carries the ETA tax codes a factory invoices with, and only those', async () => {
    const site = (await h.value.pool.query(`SELECT id FROM sites WHERE code = 'BNF'`)).rows[0];
    await h.value.pool.query(
      `INSERT INTO eta_tax_codes (site_id, code, subtype, name_en, name_ar, rate, active)
       VALUES ($1, 'T1', 'CFG59', 'VAT standard', 'ضريبة القيمة المضافة', 14, true)
       ON CONFLICT (site_id, code, subtype) DO UPDATE SET rate = 14, active = true`,
      [site.id],
    );
    const file = await exportConfiguration();
    const mine = (file.etaTaxCodes ?? []).find((c) => c.siteCode === 'BNF' && c.subtype === 'CFG59');
    expect(mine).toMatchObject({ code: 'T1', rate: 14, active: true });
    // The issuer profile and its secret never travel in the file.
    expect(JSON.stringify(file)).not.toMatch(/taxpayer|clientSecret|client_secret/i);

    const next: ConfigFile = structuredClone(file);
    next.etaTaxCodes = [
      ...(next.etaTaxCodes ?? []).map((c) => (c.subtype === 'CFG59' ? { ...c, rate: 15 } : c)),
      { siteCode: 'BNF', code: 'T2', subtype: 'CFG59', nameEn: 'Withholding', nameAr: 'خصم من المنبع', rate: 3, active: true },
      { siteCode: 'ZZZ', code: 'T1', subtype: '', nameEn: 'Nowhere', nameAr: 'لا مكان', rate: 1, active: true },
    ];
    const preview = await importFile(next, true);
    expect(preview.status).toBe(200);
    expect(preview.body.counts.eta_tax_code).toMatchObject({ created: 1, updated: 1, skipped: 1 });
    expect(preview.body.warnings.some((w) => w.includes('ZZZ'))).toBe(true);

    const applied = await importFile(next);
    expect(applied.status).toBe(200);
    expect(applied.body.counts.eta_tax_code).toMatchObject({ created: 1, updated: 1, skipped: 1 });
    const rows = (await h.value.pool.query(
      `SELECT code, rate FROM eta_tax_codes WHERE site_id = $1 AND subtype = 'CFG59' ORDER BY code`,
      [site.id],
    )).rows;
    expect(rows.map((r) => [r.code, Number(r.rate)])).toEqual([['T1', 15], ['T2', 3]]);

    // Reading the same file again changes no tax code.
    const again = await importFile(next);
    expect(again.body.counts.eta_tax_code).toMatchObject({ created: 0, updated: 0 });
  });

it('carries role definitions, so grants and cycle stages naming a custom role land', async () => {
    const file = await exportConfiguration();
    const standard = (file.roles ?? []).find((r) => r.code === 'standard_user');
    expect(standard).toMatchObject({ isDefault: true, active: true });
    expect((file.roles ?? []).find((r) => r.code === 'cfo')).toMatchObject({ topApprover: true });
    // Which roles are system roles is this installation's own marker.
    expect(JSON.stringify(file.roles)).not.toContain('isSystem');

    const next: ConfigFile = structuredClone(file);
    next.roles = [...(next.roles ?? []), {
      code: 'cfg59_reviewer', nameEn: 'Config Reviewer', nameAr: 'مراجع', active: true,
      allSites: false, siteWideView: false, topApprover: false, adminGrantOnly: false,
      signupOffered: false, isDefault: false, claimScope: 'none', sortOrder: 900,
      capabilities: ['documents.approve', 'nope.not_a_capability'],
    }];
    next.cycles = [...next.cycles, {
      code: 'CFG59_CYCLE', name: 'CFG59 cycle', terminalState: 'APPROVED',
      steps: [{ stepNo: 1, roleCode: 'cfg59_reviewer', resolver: 'fixed_role', actionKind: 'approve', returnTo: 'creator', requiresSignature: false }],
    }];
    const employee = next.accounts.find((a) => a.email === 'employee@flow.test')!;
    employee.roleCodes = [...employee.roleCodes, 'cfg59_reviewer'];

    const preview = await importFile(next, true);
    expect(preview.status).toBe(200);
    expect(preview.body.counts.role).toMatchObject({ created: 1, updated: 0 });
    expect(preview.body.warnings.some((w) => w.includes('nope.not_a_capability'))).toBe(true);

    // A widening bundle waits for a checker; the helper approves as the GM.
    const applied = await importFile(next);
    expect(applied.status).toBe(200);
    expect(applied.body.counts.role).toMatchObject({ created: 1, updated: 0 });
    const role = (await h.value.pool.query(
      `SELECT is_system, top_approver FROM roles WHERE code = 'cfg59_reviewer'`)).rows[0];
    expect(role).toMatchObject({ is_system: false, top_approver: false });
    expect(await count(`SELECT count(*)::int AS n FROM role_capabilities WHERE role_code = 'cfg59_reviewer'`)).toBe(1);
    expect(await count(
      `SELECT count(*)::int AS n FROM access_rules WHERE code = 'cap:documents.approve:role:cfg59_reviewer' AND origin = 'generated'`)).toBe(1);
    expect(await count(
      `SELECT count(*)::int AS n FROM user_roles ur JOIN roles r ON r.id = ur.role_id
         JOIN users u ON u.id = ur.user_id WHERE r.code = 'cfg59_reviewer' AND lower(u.email) = 'employee@flow.test'`)).toBe(1);
    expect(await count(
      `SELECT count(*)::int AS n FROM workflow_steps ws JOIN workflows w ON w.id = ws.workflow_id
        WHERE w.code = 'CFG59_CYCLE' AND ws.role_code = 'cfg59_reviewer'`)).toBe(1);

    // Reading the same file again changes no role (the dropped capability
    // is dropped again, with the same warning, and nothing else moves).
    const again = await importFile(next);
    expect(again.body.counts.role).toMatchObject({ created: 0, updated: 0 });

    // Only the Administrator may raise a role to top approver: the CFO's
    // file lands clamped, with the warning naming what was not applied.
    const raising: ConfigFile = structuredClone(await exportConfiguration());
    raising.roles = [...(raising.roles ?? []), {
      code: 'cfg59_top', nameEn: 'Config Top', nameAr: 'قمة', active: true,
      allSites: true, siteWideView: true, topApprover: true, adminGrantOnly: true,
      signupOffered: false, isDefault: false, claimScope: 'global', sortOrder: 910,
      capabilities: ['documents.approve'],
    }];
    const clamped = await importFile(raising);
    expect(clamped.status).toBe(200);
    expect(clamped.body.warnings.some((w) => w.includes('cfg59_top') && w.includes('Administrator'))).toBe(true);
    const top = (await h.value.pool.query(
      `SELECT top_approver, all_sites, admin_grant_only FROM roles WHERE code = 'cfg59_top'`)).rows[0];
    expect(top).toMatchObject({ top_approver: false, all_sites: false, admin_grant_only: true });
  });
});
