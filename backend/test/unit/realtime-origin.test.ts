import { describe, expect, it } from 'vitest';
import { originAllowed } from '../../src/interfaces/http/realtime-origin.js';

const allowed = ['https://app.example.test'];

describe('live-update handshake origin', () => {
  it('an allowed browser origin passes and an unknown one is refused', () => {
    expect(originAllowed('https://app.example.test', allowed, false)).toBe(true);
    expect(originAllowed('https://evil.example.test', allowed, false)).toBe(false);
  });

  it('a handshake without an Origin (the mobile app) passes by default', () => {
    expect(originAllowed(undefined, allowed, false)).toBe(true);
  });

  it('a handshake without an Origin is refused when the deployment requires one', () => {
    expect(originAllowed(undefined, allowed, true)).toBe(false);
    expect(originAllowed('https://app.example.test', allowed, true)).toBe(true);
  });
});
