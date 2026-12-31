import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, TEST_PASSWORD, type Harness } from './harness.js';

let h: Harness;

beforeAll(async () => {
  h = await startHarness();
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

/**
 * The two rules he asked for, at the door where they belong: a name carries no digits, a number
 * carries no letters, and a company email carries @flow. Each refusal names the field and the reason.
 */
describe('names, numbers and company emails', () => {
  it('refuses a name with a digit on an account the administrator creates', async () => {
    const token = await h.login('cfo');
    const r = await h.call('POST', '/users', {
      token,
      body: { email: 'second@flow', fullName: 'Ahmed 2nd', password: TEST_PASSWORD, roleCodes: ['standard_user'] },
    });
    expect(r.status).toBe(422);
    expect(r.body.error.fields.fullName).toBe('name_digits');
  });

  it('refuses an email outside the company domain on a new account', async () => {
    const token = await h.login('cfo');
    const r = await h.call('POST', '/users', {
      token,
      body: { email: 'someone@gmail.com', fullName: 'Ahmed Hassan', password: TEST_PASSWORD, roleCodes: ['standard_user'] },
    });
    expect(r.status).toBe(422);
    expect(r.body.error.fields.email).toBe('email_domain');
  });

  it('accepts a company email and a plain name', async () => {
    const token = await h.login('cfo');
    const r = await h.call('POST', '/users', {
      token,
      body: { email: 'plain.name@flow', fullName: 'Ahmed Hassan', password: TEST_PASSWORD, roleCodes: ['standard_user'] },
    });
    expect([201, 202]).toContain(r.status);
  });

  it('refuses digits in a location name and in an Arabic department name', async () => {
    const token = await h.login('cfo');
    const site = await h.call('POST', '/sites', { token, body: { code: 'TST', nameEn: 'Test 2', nameAr: 'تجربة' } });
    expect(site.status).toBe(422);
    expect(site.body.error.fields.nameEn).toBe('name_digits');
    const dept = await h.call('POST', '/departments', { token, body: { siteId: h.sites.F1, nameEn: 'Quality', nameAr: 'الجودة 2' } });
    expect(dept.status).toBe(422);
    expect(dept.body.error.fields.nameAr).toBe('name_digits');
  });

  it('refuses digits in a role name', async () => {
    const token = await h.login('cfo');
    const r = await h.call('POST', '/roles', {
      token,
      body: { code: 'reviewer_two', nameEn: 'Reviewer 2', nameAr: 'مراجع', allSites: false, siteWideView: false, topApprover: false, adminGrantOnly: false, signupOffered: false, claimScope: 'none', capabilities: [] },
    });
    expect(r.status).toBe(422);
    expect(r.body.error.fields.nameEn).toBe('name_digits');
  });

  it('names the reason when a number carries a letter', async () => {
    const token = await h.login('employee');
    const r = await h.call('POST', '/documents', {
      token,
      body: { docTypeId: h.ids.docType, siteId: h.sites.F1, summary: 'Paper', amount: '12a', currency: 'EGP', payload: {} },
    });
    expect(r.status).toBe(422);
    expect(r.body.error.fields.amount).toBe('number_letters');
  });

  it('refuses a public sign-up with an email outside the company domain', async () => {
    const r = await h.call('POST', '/auth/register', {
      body: { fullName: 'Mona Adel', email: 'mona@example.com', password: TEST_PASSWORD, jobTitle: 'Accountant' },
    });
    expect(r.status).toBe(422);
    expect(r.body.error.fields.email).toBe('email_domain');
  });
});
