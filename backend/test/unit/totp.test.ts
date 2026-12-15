import { describe, expect, it } from 'vitest';
import {
  base32Decode,
  base32Encode,
  hotpCode,
  isRecoveryCodeShape,
  newRecoveryCode,
  normalizeRecoveryCode,
  otpauthUri,
  qrModules,
  verifyTotp,
} from '../../src/domain/totp.js';

const settings = { digits: 6, periodSeconds: 30, windowSteps: 1 };

describe('base32', () => {
  it('round-trips and reads what authenticators write', () => {
    for (const text of ['f', 'fo', 'foo', 'foob', 'fooba', 'foobar']) {
      expect(base32Decode(base32Encode(Buffer.from(text)))?.toString()).toBe(text);
    }
    // RFC 4648 vectors.
    expect(base32Encode(Buffer.from('foobar'))).toBe('MZXW6YTBOI');
    expect(base32Decode('mzxw6ytboi')?.toString()).toBe('foobar');
    expect(base32Decode('not base32!')).toBeNull();
    expect(base32Decode('')).toBeNull();
  });
});

describe('hotp/totp', () => {
  // RFC 4226 Appendix D: secret "12345678901234567890".
  const secret = Buffer.from('12345678901234567890');
  it('matches the RFC 4226 vectors', () => {
    const expected = ['755224', '287082', '359152', '969429', '338314', '254676', '287922', '162583', '399871', '520489'];
    expected.forEach((code, counter) => expect(hotpCode(secret, counter, 6)).toBe(code));
  });

  it('matches the RFC 6238 SHA-1 vectors (8 digits)', () => {
    // Times in seconds, from RFC 6238 Appendix B.
    const vectors: Array<[number, string]> = [
      [59, '94287082'],
      [1111111109, '07081804'],
      [1111111111, '14050471'],
      [1234567890, '89005924'],
      [2000000000, '69279037'],
      [20000000000, '65353130'],
    ];
    for (const [seconds, code] of vectors) {
      expect(hotpCode(secret, Math.floor(seconds / 30), 8)).toBe(code);
    }
  });

  it('verifies inside the window, names the counter, and refuses outside it', () => {
    const at = 1_700_000_000_000;
    const counter = Math.floor(at / 30_000);
    expect(verifyTotp(secret, hotpCode(secret, counter, 6), settings, at)).toBe(counter);
    expect(verifyTotp(secret, hotpCode(secret, counter - 1, 6), settings, at)).toBe(counter - 1);
    expect(verifyTotp(secret, hotpCode(secret, counter + 1, 6), settings, at)).toBe(counter + 1);
    expect(verifyTotp(secret, hotpCode(secret, counter + 2, 6), settings, at)).toBeNull();
    expect(verifyTotp(secret, '00000', settings, at)).toBeNull();
    expect(verifyTotp(secret, 'abcdef', settings, at)).toBeNull();
  });
});

describe('otpauth uri and qr', () => {
  it('carries issuer, account and the parameters the verifier uses', () => {
    const uri = otpauthUri('Flow', 'cfo@flow.test', 'JBSWY3DPEHPK3PXP', settings);
    expect(uri).toContain('otpauth://totp/Flow:cfo%40flow.test');
    expect(uri).toContain('secret=JBSWY3DPEHPK3PXP');
    expect(uri).toContain('issuer=Flow');
    expect(uri).toContain('digits=6');
    expect(uri).toContain('period=30');
    const rows = qrModules(uri);
    expect(rows.length).toBeGreaterThan(20);
    expect(rows.every((r) => r.length === rows.length && /^[01]+$/.test(r))).toBe(true);
  });
});

describe('recovery codes', () => {
  it('are grouped, unique, and normalize for verification', () => {
    const codes = new Set(Array.from({ length: 50 }, () => newRecoveryCode()));
    expect(codes.size).toBe(50);
    for (const code of codes) {
      expect(code).toMatch(/^[A-Z2-7]{4}-[A-Z2-7]{4}-[A-Z2-7]{4}-[A-Z2-7]{4}$/);
      expect(isRecoveryCodeShape(code)).toBe(true);
      expect(normalizeRecoveryCode(code.toLowerCase().replaceAll('-', ' '))).toBe(normalizeRecoveryCode(code));
    }
    expect(isRecoveryCodeShape('123456')).toBe(false);
  });
});
