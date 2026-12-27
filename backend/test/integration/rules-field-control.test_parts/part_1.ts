import { describe, expect, it } from 'vitest';
import { draft, h, employee, SECRET, denyViewField, rule, pdfUnavailable, otherFactory } from './part_0.js';

describe('a field rule on what a person reads', () => {
  it('takes the key out of the detail and names it in the left-out list, rather than blanking it', async () => {
    const paper = await draft();
    const open = await h.value.call('GET', `/documents/${paper.id}`, { token: employee.value });
    expect(open.body.payload.justification).toBe(SECRET);
    expect(open.body.fieldsLeftOut).toEqual([]);

    const hide = await denyViewField('justification');
    try {
      const detail = await h.value.call('GET', `/documents/${paper.id}`, { token: employee.value });
      expect(detail.status).toBe(200);
      expect(detail.body.payload.justification).toBeUndefined();
      expect(Object.keys(detail.body.payload)).not.toContain('justification');
      expect(detail.body.fields.map((f: { key: string }) => f.key)).not.toContain('justification');
      // The value is not in the response at all: not the key with an empty string, and not the text.
      expect(JSON.stringify(detail.body)).not.toContain(SECRET);
      // The paper says what it left out, by name, in the same list an automation run records.
      expect(detail.body.fieldsLeftOut).toEqual(['justification']);
    } finally {
      await hide.drop();
    }
  }, 60_000);

  it('takes the amount out of the detail and the list row, and names it in both', async () => {
    const paper = await draft();
    const hide = await rule({ subject: { kind: 'everyone' }, action: 'documents.viewAmount', resource: { kind: 'global' }, effect: 'deny', note: 'no amounts' });
    try {
      const detail = await h.value.call('GET', `/documents/${paper.id}`, { token: employee.value });
      expect(detail.body.amount).toBeUndefined();
      expect(detail.body.fieldsLeftOut).toContain('amount');

      const list = await h.value.call('GET', '/documents', { token: employee.value });
      const row = list.body.items.find((x: { id: string }) => x.id === paper.id);
      expect(row).toBeTruthy();
      expect(row.amount).toBeUndefined();
      expect(row.fieldsLeftOut).toContain('amount');
      // A row of a paper the reader may not see the amount of does not read as a paper without one.
      expect(row.currency).toBe('EGP');
    } finally {
      await hide.drop();
    }
  }, 60_000);

  it('reads a condition on the paper itself, so a rule about the amount decides the field', async () => {
    const big = await draft(undefined, '600.00');
    const small = await draft(undefined, '50.00');
    const hide = await denyViewField('justification', { fact: 'paper.amount', op: 'gt', value: 500 });
    try {
      const above = await h.value.call('GET', `/documents/${big.id}`, { token: employee.value });
      expect(above.body.payload.justification).toBeUndefined();
      expect(above.body.fieldsLeftOut).toContain('justification');
      const below = await h.value.call('GET', `/documents/${small.id}`, { token: employee.value });
      expect(below.body.payload.justification).toBe(SECRET);
      expect(below.body.fieldsLeftOut).toEqual([]);
    } finally {
      await hide.drop();
    }
  }, 60_000);

  it('carries the rule into the print sheet and into the data the PDF is drawn from', async () => {
    const paper = await draft();
    const hide = await denyViewField('justification');
    try {
      const sheet = await h.value.call('GET', `/documents/${paper.id}/print-sheet`, { token: employee.value });
      expect(sheet.status, JSON.stringify(sheet.body)).toBe(200);
      const printed = sheet.body.detail ?? sheet.body;
      expect(printed.payload.justification).toBeUndefined();
      expect(printed.fieldsLeftOut).toEqual(['justification']);
      expect(JSON.stringify(sheet.body)).not.toContain(SECRET);

      // The PDF is rendered from exactly this data, so the sheet that leaves the building carries the
      // same absence; the route itself still answers the account that may open the paper.
      const principal = await h.value.services.users.loadPrincipal(h.value.pool, h.value.ids['employee']!);
      const voucher = await h.value.services.documentReads.voucher(principal!, paper.id);
      expect((voucher.detail as { payload: Record<string, unknown> }).payload.justification).toBeUndefined();
    } finally {
      await hide.drop();
    }
  }, 60_000);

  it('renders the PDF for the account that may open the paper, from that same filtered data', async (ctx) => {
    if (pdfUnavailable.value) ctx.skip(pdfUnavailable.value);
    const paper = await draft();
    const hide = await denyViewField('justification');
    try {
      const pdf = await h.value.call('GET', `/documents/${paper.id}/pdf`, { token: employee.value, raw: true });
      expect(pdf.status).toBe(200);
      expect(Buffer.from(pdf.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
    } finally {
      await hide.drop();
    }
  }, 60_000);

  it('answers 404, not 403, to a person the paper is out of reach for, on every path', async () => {
    const paper = await draft();
    const detail = await h.value.call('GET', `/documents/${paper.id}`, { token: otherFactory.value });
    expect(detail.status).toBe(404);
    const sheet = await h.value.call('GET', `/documents/${paper.id}/print-sheet`, { token: otherFactory.value });
    expect(sheet.status).toBe(404);
    const pdf = await h.value.call('GET', `/documents/${paper.id}/pdf`, { token: otherFactory.value });
    expect(pdf.status).toBe(404);
    const messages = await h.value.call('GET', `/documents/${paper.id}/messages`, { token: otherFactory.value });
    expect(messages.status).toBe(404);
    const posted = await h.value.call('POST', `/documents/${paper.id}/messages`, { token: otherFactory.value, body: { body: 'hello' } });
    expect(posted.status).toBe(404);
    // A 403 would confirm the paper exists for any id someone tries; none of these answers do.
    for (const answer of [detail, sheet, pdf, messages, posted]) expect(JSON.stringify(answer.body)).not.toContain(paper.id);
  }, 60_000);

  it('leaves the chat and the timeline with no field values to read', async () => {
    const paper = await draft();
    const hide = await denyViewField('justification');
    try {
      const posted = await h.value.call('POST', `/documents/${paper.id}/messages`, { token: employee.value, body: { body: 'Checking the line' } });
      expect(posted.status).toBe(201);
      const messages = await h.value.call('GET', `/documents/${paper.id}/messages`, { token: employee.value });
      expect(JSON.stringify(messages.body)).not.toContain(SECRET);
      const detail = await h.value.call('GET', `/documents/${paper.id}`, { token: employee.value });
      expect(JSON.stringify(detail.body.handover)).not.toContain(SECRET);
      expect(JSON.stringify(detail.body.steps)).not.toContain(SECRET);
    } finally {
      await hide.drop();
    }
  }, 60_000);
});
