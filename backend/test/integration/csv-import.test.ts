import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';
import { toXlsx } from '../../src/application/productivity/tabular-export.js';
import { PDFDocument, StandardFonts } from 'pdf-lib';

let h: Harness;
let cfo: string;
let employee: string;

beforeAll(async () => {
  h = await startHarness();
  cfo = await h.login('cfo');
  employee = await h.login('employee');
}, 180_000);
afterAll(async () => {
  await h?.stop();
});

const usersCsv = [
  'email,full_name,job_title,locale,site_code,department_name',
  'imported.one@flow.test,Imported One,Accountant,en,BNF,Production',
  'employee@flow.test,Already Here,,,,',
  'not-an-email,Bad Row,,,,',
].join('\n');

describe('csv import (#60)', () => {
  it('previews users without writing, then commits disabled standard accounts only', async () => {
    const preview = await h.call('POST', '/csv-import', { token: cfo, body: { kind: 'users', csv: usersCsv, dryRun: true } });
    expect(preview.status).toBe(200);
    expect(preview.body).toMatchObject({ total: 3, ready: 1, created: 0, failed: 2 });
    const before = await h.pool.query("SELECT count(*)::int AS n FROM users WHERE email = 'imported.one@flow.test'");
    expect(before.rows[0].n).toBe(0);

    const commit = await h.call('POST', '/csv-import', { token: cfo, body: { kind: 'users', csv: usersCsv, dryRun: false } });
    expect(commit.status).toBe(200);
    expect(commit.body).toMatchObject({ total: 3, created: 1, failed: 2 });
    const created = await h.pool.query(
      `SELECT u.status, u.department_id IS NOT NULL AS has_department,
              (SELECT array_agg(r.code) FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = u.id) AS roles,
              (SELECT count(*)::int FROM user_sites us WHERE us.user_id = u.id) AS sites,
              (SELECT count(*)::int FROM user_type_grants g WHERE g.user_id = u.id) AS grants
       FROM users u WHERE u.email = 'imported.one@flow.test'`,
    );
    expect(created.rows[0]).toMatchObject({ status: 'disabled', has_department: true, roles: ['standard_user'], sites: 0, grants: 0 });
    const audit = await h.pool.query("SELECT count(*)::int AS n FROM audit_log WHERE entity = 'csv_import' AND action = 'import'");
    expect(audit.rows[0].n).toBe(1);

    // Re-committing the same file creates nobody twice.
    const again = await h.call('POST', '/csv-import', { token: cfo, body: { kind: 'users', csv: usersCsv, dryRun: false } });
    expect(again.body).toMatchObject({ created: 0, failed: 3 });
  });

  it('refuses user import to accounts without the role', async () => {
    const refused = await h.call('POST', '/csv-import', { token: employee, body: { kind: 'users', csv: usersCsv, dryRun: true } });
    expect(refused.status).toBe(403);
  });

  it('imports papers as the importer\u2019s drafts, formula-safe, idempotent on retry', async () => {
    const csv = [
      'type_code,site_code,summary,amount,currency,field_payee,field_paymentMethod,field_purpose',
      'CDV,BNF,=March cartons,1250.50,EGP,Acme,cash,Cartons for March',
      'CDV,RNF,Wrong factory for me,10,EGP,Acme,cash,No access',
      'XXX,BNF,Unknown type,10,EGP,Acme,cash,No type',
    ].join('\n');
    const preview = await h.call('POST', '/csv-import', { token: employee, body: { kind: 'papers', csv, dryRun: true } });
    expect(preview.status).toBe(200);
    expect(preview.body).toMatchObject({ total: 3, ready: 1, failed: 2 });

    const headers = { 'idempotency-key': 'csv-import-test-1' };
    const commit = await h.call('POST', '/csv-import', { token: employee, headers, body: { kind: 'papers', csv, dryRun: false } });
    expect(commit.body).toMatchObject({ created: 1, failed: 2 });
    const retry = await h.call('POST', '/csv-import', { token: employee, headers, body: { kind: 'papers', csv, dryRun: false } });
    expect(retry.body.rows.find((r: { line: number }) => r.line === 2)?.id)
      .toBe(commit.body.rows.find((r: { line: number }) => r.line === 2)?.id);
    const drafts = await h.pool.query("SELECT summary, status FROM documents WHERE summary LIKE '%March cartons'");
    expect(drafts.rows).toEqual([{ summary: "'=March cartons", status: 'DRAFT' }]);
  });

  it('imports the same users from an .xlsx file, preview then commit', async () => {
    const bytes = toXlsx({
      title: 'Users',
      headers: ['email', 'full_name', 'job_title', 'locale', 'site_code', 'department_name'],
      rows: [
        ['imported.xlsx@flow.test', 'Imported Xlsx', 'Accountant', 'en', 'BNF', 'Production'],
        ['not-an-email', 'Bad Row', null, null, null, null],
      ],
    });
    const xlsxBase64 = bytes.toString('base64');
    const preview = await h.call('POST', '/csv-import', { token: cfo, body: { kind: 'users', xlsxBase64, dryRun: true } });
    expect(preview.status).toBe(200);
    expect(preview.body).toMatchObject({ total: 2, ready: 1, created: 0, failed: 1 });
    const commit = await h.call('POST', '/csv-import', { token: cfo, body: { kind: 'users', xlsxBase64, dryRun: false } });
    expect(commit.body).toMatchObject({ total: 2, created: 1, failed: 1 });
    const created = await h.pool.query(
      "SELECT status FROM users WHERE email = 'imported.xlsx@flow.test'",
    );
    expect(created.rows[0].status).toBe('disabled');
    const audit = await h.pool.query(
      "SELECT after->>'format' AS format FROM audit_log WHERE entity = 'csv_import' AND action = 'import' ORDER BY seq DESC LIMIT 1",
    );
    expect(audit.rows[0].format).toBe('xlsx');

    const notXlsx = await h.call('POST', '/csv-import', {
      token: cfo,
      body: { kind: 'users', xlsxBase64: Buffer.from('email,full_name').toString('base64'), dryRun: true },
    });
    expect(notXlsx.status).toBe(422);
  });

  it('imports old papers from a text-layer PDF table, preview then commit', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([1000, 595]);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const cols = [30, 110, 190, 430, 510, 600, 700, 830];
    const rows = [
      ['type_code', 'site_code', 'summary', 'amount', 'currency', 'field_payee', 'field_paymentMethod', 'field_purpose'],
      ['CDV', 'BNF', 'March cartons from PDF', '1250.50', 'EGP', 'Acme', 'cash', 'Cartons'],
      ['XXX', 'BNF', 'Unknown type from PDF', '10', 'EGP', 'Acme', 'cash', 'No type'],
    ];
    rows.forEach((row, i) => row.forEach((cell, j) => {
      page.drawText(cell, { x: cols[j]!, y: 520 - i * 24, size: 9, font });
    }));
    const pdfBase64 = Buffer.from(await doc.save()).toString('base64');

    const preview = await h.call('POST', '/csv-import', { token: employee, body: { kind: 'papers', pdfBase64, dryRun: true } });
    expect(preview.status).toBe(200);
    expect(preview.body).toMatchObject({ total: 2, ready: 1, created: 0, failed: 1 });

    const headers = { 'idempotency-key': 'pdf-import-test-1' };
    const commit = await h.call('POST', '/csv-import', { token: employee, headers, body: { kind: 'papers', pdfBase64, dryRun: false } });
    expect(commit.body).toMatchObject({ created: 1, failed: 1 });
    const retry = await h.call('POST', '/csv-import', { token: employee, headers, body: { kind: 'papers', pdfBase64, dryRun: false } });
    expect(retry.body.rows.find((r: { line: number }) => r.line === 2)?.id)
      .toBe(commit.body.rows.find((r: { line: number }) => r.line === 2)?.id);
    const drafts = await h.pool.query("SELECT summary, status FROM documents WHERE summary = 'March cartons from PDF'");
    expect(drafts.rows).toEqual([{ summary: 'March cartons from PDF', status: 'DRAFT' }]);
    const audit = await h.pool.query(
      "SELECT after->>'format' AS format FROM audit_log WHERE entity = 'csv_import' AND action = 'import' ORDER BY seq DESC LIMIT 1",
    );
    expect(audit.rows[0].format).toBe('pdf');

    const notPdf = await h.call('POST', '/csv-import', {
      token: employee,
      body: { kind: 'papers', pdfBase64: Buffer.from('type_code,site_code').toString('base64'), dryRun: true },
    });
    expect(notPdf.status).toBe(422);
    // The accounts gate runs before PDF parsing: even unreadable bytes
    // get the 403, never a parse attempt.
    const gated = await h.call('POST', '/csv-import', {
      token: employee,
      body: { kind: 'users', pdfBase64: Buffer.from('not a pdf').toString('base64'), dryRun: true },
    });
    expect(gated.status).toBe(403);
  });
});
