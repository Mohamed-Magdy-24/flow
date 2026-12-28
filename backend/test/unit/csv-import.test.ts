import { describe, expect, it } from 'vitest';
import { formulaSafeText, parseCsvPapers, parseCsvUsers } from '../../src/domain/csv-import.js';
import { parseCsv } from '../../src/application/archive-core.js';

describe('csv import (#60) row validation', () => {
  it('accepts a clean user row and normalises the email', () => {
    const parsed = parseCsvUsers(parseCsv('email,full_name,job_title,locale,site_code,department_name\n  Sara@Example.com ,Sara Adel,Accountant,ar,F1,Finance\n'));
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows).toMatchObject([{ line: 2, email: 'sara@example.com', fullName: 'Sara Adel', locale: 'ar', siteCode: 'F1', departmentName: 'Finance' }]);
  });

  it('refuses a password column, unknown columns and missing required columns', () => {
    const parsed = parseCsvUsers(parseCsv('email,password,role\nsara@example.com,secret,cfo\n'));
    expect(parsed.rows).toEqual([]);
    expect(parsed.errors.map((e) => e.field)).toEqual(expect.arrayContaining(['password', 'role', 'full_name']));
  });

  it('reports bad emails, duplicates in the file and a department without its factory', () => {
    const parsed = parseCsvUsers(parseCsv([
      'email,full_name,department_name',
      'not-an-email,Bad Row,',
      'sara@example.com,Sara Adel,Finance',
      'SARA@example.com,Sara Again,',
    ].join('\n')));
    expect(parsed.rows).toEqual([]);
    expect(parsed.errors.map((e) => `${e.line}:${e.field}`)).toEqual(['2:email', '3:department_name', '4:email']);
  });

  it('neutralises formula-leading text instead of storing it live', () => {
    expect(formulaSafeText('=2+5+cmd')).toEqual({ text: "'=2+5+cmd", neutralised: true });
    expect(formulaSafeText('\t@SUM(A1)')).toEqual({ text: "'@SUM(A1)", neutralised: true });
    expect(formulaSafeText("'- urgent")).toEqual({ text: "'- urgent", neutralised: true });
    expect(formulaSafeText('-5')).toEqual({ text: '-5', neutralised: false });
    expect(formulaSafeText('March invoice')).toEqual({ text: 'March invoice', neutralised: false });
    const parsed = parseCsvPapers(parseCsv('type_code,site_code,summary\nCDV,F1,=HYPERLINK("http://x")\n'));
    expect(parsed.rows[0]?.summary.startsWith("'=")).toBe(true);
    expect(parsed.rows[0]?.warnings).toHaveLength(1);
  });

  it('validates paper amount, currency and field columns', () => {
    const parsed = parseCsvPapers(parseCsv([
      'type_code,site_code,summary,amount,currency,field_supplier,field_quantity,field_paymentMethod',
      'cdv,F1,March cartons,1250.50,egp,Acme,40,cash',
      'CDV,F1,Bad amount,1,2,EGPX,,,',
    ].join('\n')));
    expect(parsed.rows).toHaveLength(1);
    // camelCase form-field keys keep their case; known headers do not need to.
    expect(parsed.rows[0]).toMatchObject({ typeCode: 'CDV', amount: '1250.50', currency: 'EGP', fields: { supplier: 'Acme', quantity: '40', paymentMethod: 'cash' } });
    expect(parsed.errors.length).toBeGreaterThan(0);
  });
});
