import type { TFunction } from 'i18next';
import type { IntegrationCall } from '../../../shared/api/types';

/**
 * What a call in the log actually meant, in a sentence. The table already carries the codes; a person
 * reading it wants to know whether something was sent, whether it arrived, and whether Flow will try
 * again - in his own language, without decoding a badge.
 */
export function callMeaning(t: TFunction, call: IntegrationCall): string {
  const connection = call.connectionCode ?? '';
  if (call.direction === 'inbound') {
    if (call.state === 'delivered') return t('integrations.meaning.inboundDelivered', { connection });
    if (call.state === 'failed' || call.state === 'dead') return t('integrations.meaning.inboundRefused', { connection });
    return t('integrations.meaning.inboundWaiting', { connection });
  }
  if (call.state === 'delivered') return t('integrations.meaning.outboundDelivered', { connection, ms: call.latencyMs ?? 0 });
  if (call.state === 'pending') return t('integrations.meaning.outboundWaiting', { connection });
  if (call.state === 'dead') return t('integrations.meaning.outboundStopped', { connection, attempts: call.attempt });
  return t('integrations.meaning.outboundRetrying', { connection, attempts: call.attempt });
}
