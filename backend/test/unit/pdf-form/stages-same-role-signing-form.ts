import { describe, expect, it } from 'vitest';
import { inspectPdf, renderFilledPdf } from '../../../src/infrastructure/pdf/pdf-form.js';
import { flatCdv, SIGNATURE_PNG } from './scanning-printed-paper-form.js';

describe('two stages of the same role signing one form', () => {
  it('puts each signer\u2019s own mark on a line instead of the last signer on both', async () => {
    const template = await flatCdv();
    const { fields } = await inspectPdf(template);
    // Prepared by and Approved by are both mapped to the accountant role.
    const mapped = fields.map((f) =>
      f.kind === 'signature' && (f.label === 'Prepared by' || f.label === 'Approved by') ? { ...f, roleCode: 'accountant' } : f,
    );
    const wider = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAgAAAACCAYAAABllJ3tAAAAEUlEQVR4nGNgYGD4TwDjVwAA9lkP8S0J5McAAAAASUVORK5CYII=',
      'base64',
    );
    const rendered = await renderFilledPdf(template, mapped, {}, [
      { roleCode: 'accountant', signerName: 'Alice Preparer', mime: 'image/png', bytes: SIGNATURE_PNG },
      { roleCode: 'accountant', signerName: 'Bob Checker', mime: 'image/png', bytes: wider },
    ], { mode: 'inputs' });
    // Both pictures are embedded: the 4-wide preparer mark and the 8-wide checker mark.
    const raw = Buffer.from(rendered).toString('latin1');
    expect(raw).toContain('/Width 4');
    expect(raw).toContain('/Width 8');
  });
});
