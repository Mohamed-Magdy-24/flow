import { describe, expect, it } from 'vitest';
import { signedDocument } from '../../src/application/eta-submission-service.js';
import { canonicalize } from '../../src/domain/eta/canonical.js';

describe('putting the signature into the document', () => {
  const payload = '{"issuer":{"id":"113317713"},"internalID":"PR-1","totalAmount":100}';

  it('keeps the signed bytes and appends the signature section', () => {
    const signed = signedDocument(payload, 'SIGNATUREVALUE');
    expect(signed).toBe('{"issuer":{"id":"113317713"},"internalID":"PR-1","totalAmount":100,"signatures":[{"type":"I","value":"SIGNATUREVALUE"}]}');
  });

  it('leaves the canonical form of the signed content untouched', () => {
    // ETA signs the document without the signature section, so adding it must not disturb the
    // serialization the signature covers: the original canonical text has to remain a prefix.
    const signed = signedDocument(payload, 'SIGNATUREVALUE');
    expect(canonicalize(signed).startsWith(canonicalize(payload))).toBe(true);
  });

  it('refuses something that is not a JSON object', () => {
    expect(() => signedDocument('[1,2]', 'x')).toThrow();
  });
});
