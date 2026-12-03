import { createHash } from 'node:crypto';

export interface AuditEntryInput {
  readonly actorId: string | null;
  readonly entity: string;
  readonly entityId: string | null;
  readonly action: string;
  readonly before: unknown;
  readonly after: unknown;
}

export const GENESIS_HASH = '0'.repeat(64);

export function chainHash(prevHash: string, entry: AuditEntryInput, at: string): string {
  return createHash('sha256')
    .update(JSON.stringify([prevHash, entry.actorId, entry.entity, entry.entityId, entry.action, entry.before, entry.after, at]))
    .digest('hex');
}
