import { createHash } from 'node:crypto';

export interface AuditEntryInput {
  readonly actorId: string | null;
  readonly entity: string;
  readonly entityId: string | null;
  readonly action: string;
  readonly before: unknown;
  readonly after: unknown;
  /** Factory the entry belongs to. Left out, it is worked out from the entity. Not part of the hash. */
  readonly siteId?: string | null;
}

export const GENESIS_HASH = '0'.repeat(64);

export function chainHash(prevHash: string, entry: AuditEntryInput, at: string): string {
  return createHash('sha256')
    .update(JSON.stringify([prevHash, entry.actorId, entry.entity, entry.entityId, entry.action, entry.before, entry.after, at]))
    .digest('hex');
}
