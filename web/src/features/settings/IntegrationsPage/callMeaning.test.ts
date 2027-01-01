import { describe, expect, it } from 'vitest';
import type { IntegrationCall } from '../../../shared/api/types';
import { callMeaning } from './callMeaning';

const t = ((key: string, options?: Record<string, unknown>) => `${key}|${JSON.stringify(options ?? {})}`) as unknown as Parameters<typeof callMeaning>[0];
const call = (over: Partial<IntegrationCall>): IntegrationCall => ({ id: 'c', direction: 'outbound', state: 'delivered', connectionCode: 'NAV', latencyMs: 240, attempt: 1, createdAt: '2027-01-01T00:00:00Z', ...over } as IntegrationCall);

describe('what a call in the log meant', () => {
  it('says a delivered call was accepted, with the connection and the time it took', () => {
    expect(callMeaning(t, call({}))).toBe('integrations.meaning.outboundDelivered|{"connection":"NAV","ms":240}');
  });

  it('says a failed call will be tried again, and a dead one will not', () => {
    expect(callMeaning(t, call({ state: 'failed', attempt: 2 }))).toContain('outboundRetrying');
    expect(callMeaning(t, call({ state: 'dead', attempt: 5 }))).toContain('outboundStopped');
    expect(callMeaning(t, call({ state: 'pending' }))).toContain('outboundWaiting');
  });

  it('reads an inbound call from the side that made it', () => {
    expect(callMeaning(t, call({ direction: 'inbound' }))).toContain('inboundDelivered');
    expect(callMeaning(t, call({ direction: 'inbound', state: 'failed' }))).toContain('inboundRefused');
  });
});
