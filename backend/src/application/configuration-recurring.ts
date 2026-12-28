import type pg from 'pg';
import { recurringKey, type ConfigRecurringPaper } from '../domain/configuration-file.js';
import { realSiteId, travelRefs, type RecordChange } from './configuration-travel-refs.js';

/** A value shaped like an id: ids mean nothing in the installation reading the file. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The recurring papers (#59), so a copied installation keeps whose draft
 * is raised again, of which type, at which factory, on which cadence.
 * The demo tenant never travels, and neither does a recurring paper whose
 * payload holds an id-shaped value or anything that is not a plain field
 * value: the file carries no ids, so such a paper stays behind whole
 * rather than travelling with a value that points at nothing.
 */
export async function exportRecurringPapers(pool: pg.Pool): Promise<ConfigRecurringPaper[]> {
  const rows = await pool.query(
    `SELECT lower(u.email) AS owner_email, t.code AS type_code, s.code AS site_code,
            r.summary, r.amount, r.currency, r.payload, r.cadence, r.active, r.next_run_at
       FROM recurring_papers r
       JOIN users u ON u.id = r.owner_id AND u.status = 'active'
       JOIN document_types t ON t.id = r.doc_type_id
       JOIN sites s ON s.id = r.site_id AND NOT s.is_demo
      ORDER BY lower(u.email), t.code, s.code, r.summary`,
  );
  const out: ConfigRecurringPaper[] = [];
  for (const x of rows.rows) {
    const payload = (x.payload ?? {}) as { [key: string]: unknown };
    const values = Object.values(payload);
    if (!values.every((v) => v === null || ['string', 'number', 'boolean'].includes(typeof v))) continue;
    if (values.some((v) => typeof v === 'string' && UUID.test(v))) continue;
    out.push({
      ownerEmail: x.owner_email as string,
      typeCode: x.type_code as string,
      siteCode: x.site_code as string,
      summary: x.summary as string,
      amount: x.amount === null ? null : String(x.amount),
      currency: (x.currency as string | null) ?? null,
      payload: payload as ConfigRecurringPaper['payload'],
      cadence: x.cadence as ConfigRecurringPaper['cadence'],
      active: x.active as boolean,
      nextRunAt: (x.next_run_at as Date).toISOString(),
    });
  }
  return out;
}

/**
 * Lands the file's recurring papers after the accounts, types and
 * factories they name — paused, like an automation, whatever the file
 * says: a recurring paper raises drafts on its own, so switching it on
 * is a person's decision in the installation that will raise them, and
 * the report says so. Additive: one the file does not mention is left
 * exactly as it stands, and one already here under the same natural key
 * is left alone rather than overwritten. A recurring paper grants its
 * owner nothing — the sweep raises the draft through the owner's own
 * rights and pauses if they no longer hold them — so it is neutral to
 * the privilege classifier.
 */
export async function applyRecurringPapers(
  tx: pg.PoolClient,
  recurring: readonly ConfigRecurringPaper[],
  record: RecordChange<'recurring_paper'>,
  warnings: string[],
): Promise<void> {
  if (recurring.length === 0) return;
  const refs = await travelRefs(tx);
  const held = new Set<string>(
    (await tx.query(
      `SELECT lower(u.email) AS owner_email, t.code AS type_code, s.code AS site_code, r.summary, r.cadence
         FROM recurring_papers r
         JOIN users u ON u.id = r.owner_id
         JOIN document_types t ON t.id = r.doc_type_id
         JOIN sites s ON s.id = r.site_id`,
    )).rows.map((x) => recurringKey({
      ownerEmail: x.owner_email as string, typeCode: x.type_code as string,
      siteCode: x.site_code as string, summary: x.summary as string,
      cadence: x.cadence as ConfigRecurringPaper['cadence'],
      amount: null, currency: null, payload: {}, active: false, nextRunAt: '',
    })),
  );
  for (const paper of recurring) {
    const key = recurringKey(paper);
    const skip = (warning: string, reason: string): void => {
      warnings.push(warning);
      record('recurring_paper', key, 'skipped', { reason });
    };
    const ownerId = refs.userIdByEmail.get(paper.ownerEmail);
    if (!ownerId) {
      skip(`Recurring paper ${key} skipped: this installation has no account ${paper.ownerEmail}`, 'unknown account');
      continue;
    }
    const typeId = refs.typeIdByCode.get(paper.typeCode);
    if (!typeId) {
      skip(`Recurring paper ${key} skipped: the file has no document type ${paper.typeCode}`, 'unknown type');
      continue;
    }
    const siteId = realSiteId(refs, paper.siteCode);
    if (!siteId) {
      skip(`Recurring paper ${key} skipped: the file has no factory ${paper.siteCode}`, 'unknown factory');
      continue;
    }
    if (held.has(key)) {
      record('recurring_paper', key, 'unchanged');
      continue;
    }
    await tx.query(
      `INSERT INTO recurring_papers (owner_id, doc_type_id, site_id, summary, amount, currency, payload, cadence, active, next_run_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, false, $9)`,
      [ownerId, typeId, siteId, paper.summary, paper.amount, paper.currency,
        JSON.stringify(paper.payload), paper.cadence, paper.nextRunAt],
    );
    if (paper.active) warnings.push(`Recurring paper ${key} landed paused: switch it on when this installation should raise it`);
    held.add(key);
    record('recurring_paper', key, 'created', { landedPaused: true });
  }
}
