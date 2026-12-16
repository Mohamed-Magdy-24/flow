import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { md4, ntlmChallengeFrom, ntlmType1, ntlmType3, ntowfV2, parseNtlmChallenge } from '../../src/domain/ntlm.js';

/** NTLMv2 pieces: MD4 against the RFC 1320 vectors, and a type-3 the server side can verify. */
describe('ntlm', () => {
  it('md4 matches the RFC 1320 test suite', () => {
    expect(md4(Buffer.from('')).toString('hex')).toBe('31d6cfe0d16ae931b73c59d7e0c089c0');
    expect(md4(Buffer.from('a')).toString('hex')).toBe('bde52cb31de33e46245e05fbdbd6fb24');
    expect(md4(Buffer.from('abc')).toString('hex')).toBe('a448017aaf21d8525fc10ae87aa6729d');
    expect(md4(Buffer.from('message digest')).toString('hex')).toBe('d9130a8164549fe818874806e1c7014b');
    expect(md4(Buffer.from('abcdefghijklmnopqrstuvwxyz')).toString('hex')).toBe('d79e1c308aa5bbcdeea8ed63df412da9');
    expect(
      md4(Buffer.from('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789')).toString('hex'),
    ).toBe('043f8582f241db351ce627e153e7f0e4');
  });

  it('type 1 is a negotiate message and the challenge header is read back', () => {
    const type1 = Buffer.from(ntlmType1('FACTORY'), 'base64');
    expect(type1.subarray(0, 8).toString('latin1')).toBe('NTLMSSP\0');
    expect(type1.readUInt32LE(8)).toBe(1);
    expect(ntlmChallengeFrom('Negotiate, NTLM TlRMTVNTUAACAAAA')).toBe('TlRMTVNTUAACAAAA');
    expect(ntlmChallengeFrom('Basic realm="nav"')).toBeNull();
    expect(ntlmChallengeFrom(null)).toBeNull();
  });

  it('type 3 carries a proof the server can verify, and never the password', () => {
    const serverChallenge = Buffer.from('0123456789abcdef', 'hex');
    const targetInfo = Buffer.concat([
      Buffer.from([2, 0, 12, 0]),
      Buffer.from('FACTORY', 'utf16le').subarray(0, 12),
      Buffer.from([0, 0, 0, 0]),
    ]);
    const type2 = Buffer.alloc(48 + targetInfo.length);
    Buffer.from('NTLMSSP\0', 'latin1').copy(type2, 0);
    type2.writeUInt32LE(2, 8);
    type2.writeUInt32LE(0x00800205, 20);
    serverChallenge.copy(type2, 24);
    type2.writeUInt16LE(targetInfo.length, 40);
    type2.writeUInt16LE(targetInfo.length, 42);
    type2.writeUInt32LE(48, 44);
    targetInfo.copy(type2, 48);

    const challenge = parseNtlmChallenge(type2.toString('base64'));
    expect(challenge.serverChallenge.equals(serverChallenge)).toBe(true);

    const type3 = Buffer.from(
      ntlmType3(
        challenge,
        { username: 'nav.user', password: 'correct horse', domain: 'FACTORY' },
        { clientChallenge: Buffer.from('aaaaaaaaaaaaaaaa', 'hex'), timestamp: 0n },
      ),
      'base64',
    );
    expect(type3.readUInt32LE(8)).toBe(3);
    expect(type3.includes(Buffer.from('correct horse'))).toBe(false);
    expect(type3.includes(Buffer.from('correct horse', 'utf16le'))).toBe(false);

    const field = (index: number): Buffer => {
      const at = 12 + index * 8;
      const length = type3.readUInt16LE(at);
      const offset = type3.readUInt32LE(at + 4);
      return type3.subarray(offset, offset + length);
    };
    expect(field(3).toString('utf16le')).toBe('nav.user');
    expect(field(2).toString('utf16le')).toBe('FACTORY');
    const ntResponse = field(1);
    const proof = ntResponse.subarray(0, 16);
    const blob = ntResponse.subarray(16);
    const expected = createHmac('md5', ntowfV2('nav.user', 'FACTORY', 'correct horse'))
      .update(Buffer.concat([serverChallenge, blob]))
      .digest();
    expect(proof.equals(expected)).toBe(true);
    // A wrong password proves nothing.
    const wrong = createHmac('md5', ntowfV2('nav.user', 'FACTORY', 'wrong'))
      .update(Buffer.concat([serverChallenge, blob]))
      .digest();
    expect(proof.equals(wrong)).toBe(false);
  });
});
