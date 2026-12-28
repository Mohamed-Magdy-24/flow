import type pg from 'pg';
import type { TransferChange, TransferEntity } from '../infrastructure/repositories/config-transfer-repository.js';

/** The change recorder every configuration section writes its report rows through. */
export type RecordChange<E extends TransferEntity = TransferEntity> = (
  entity: E,
  key: string,
  action: TransferChange['action'],
  detail?: { [key: string]: unknown },
) => void;

/**
 * The natural keys of this installation, read once for the sections that
 * name people, factories and types (#59): a person by email, a factory or
 * a document type by code. The demo tenant's factory codes ride along so
 * a section can refuse to land anything in it.
 */
export interface TravelRefs {
  userIdByEmail: Map<string, string>;
  siteIdByCode: Map<string, string>;
  typeIdByCode: Map<string, string>;
  demoSiteCodes: Set<string>;
}

export async function travelRefs(tx: pg.PoolClient): Promise<TravelRefs> {
  const [users, sites, types] = await Promise.all([
    tx.query("SELECT id, lower(email) AS email FROM users WHERE status <> 'deleted'"),
    tx.query('SELECT id, code, is_demo FROM sites'),
    tx.query('SELECT id, code FROM document_types'),
  ]);
  return {
    userIdByEmail: new Map(users.rows.map((x) => [x.email as string, x.id as string])),
    siteIdByCode: new Map(sites.rows.map((x) => [x.code as string, x.id as string])),
    typeIdByCode: new Map(types.rows.map((x) => [x.code as string, x.id as string])),
    demoSiteCodes: new Set(sites.rows.filter((x) => x.is_demo).map((x) => x.code as string)),
  };
}

/** A factory this installation has and that is not the demo tenant, or null. */
export function realSiteId(refs: TravelRefs, code: string): string | null {
  if (refs.demoSiteCodes.has(code)) return null;
  return refs.siteIdByCode.get(code) ?? null;
}
