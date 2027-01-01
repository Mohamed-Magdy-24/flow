import type pg from 'pg';
import { delegationKey, type ConfigDelegation } from '../domain/configuration-file.js';
import { travelRefs, type RecordChange } from './configuration-travel-refs.js';

/**
 * The live manual delegations (#59), so a copied installation keeps who
 * may act for whom instead of silently dropping every deputy. Ended
 * delegations stay behind as history, and so do escalation transfers:
 * those are scoped to one named paper, and the file carries no documents.
 * Both people must be active and share a factory that is not the demo
 * tenant — authority never crosses a factory, demo included. A
 * delegation naming a type that no longer exists stays behind too:
 * carrying it as "every type" would widen it.
 */
export async function exportDelegations(pool: pg.Pool): Promise<ConfigDelegation[]> {
  const rows = await pool.query(
    `SELECT lower(a.email) AS delegator_email, lower(b.email) AS delegate_email,
            d.starts_at, d.ends_at,
            CASE WHEN d.doc_type_ids IS NULL THEN NULL
                 ELSE (SELECT array_agg(t.code ORDER BY t.code) FROM document_types t
                        WHERE t.id = ANY(d.doc_type_ids)) END AS type_codes
       FROM delegations d
       JOIN users a ON a.id = d.delegator_id AND a.status = 'active'
       JOIN users b ON b.id = d.delegate_id AND b.status = 'active'
      WHERE d.origin = 'manual' AND d.document_id IS NULL AND d.ends_at > now()
        -- A pending delegation is not in force here, so it is not carried to another installation.
        AND d.accepted_at IS NOT NULL AND d.declined_at IS NULL
        AND EXISTS (SELECT 1 FROM user_sites x JOIN user_sites y ON y.site_id = x.site_id
                     JOIN sites s ON s.id = x.site_id AND NOT s.is_demo
                    WHERE x.user_id = d.delegator_id AND y.user_id = d.delegate_id)
        AND (d.doc_type_ids IS NULL OR (SELECT count(*) FROM document_types t
              WHERE t.id = ANY(d.doc_type_ids)) = cardinality(d.doc_type_ids))
      ORDER BY lower(a.email), lower(b.email), d.starts_at`,
  );
  return rows.rows.map((x) => ({
    delegatorEmail: x.delegator_email as string,
    delegateEmail: x.delegate_email as string,
    startsAt: (x.starts_at as Date).toISOString(),
    endsAt: (x.ends_at as Date).toISOString(),
    typeCodes: (x.type_codes as string[] | null) ?? null,
  }));
}

/**
 * Lands the file's delegations after the accounts they name. Additive,
 * like every grant in this file: a delegation the file brings is created,
 * one it does not mention is left standing — ending a delegation stays
 * on the delegations screen. One that has already ended, names a person
 * or type this installation does not have, or whose two people share no
 * real factory here, is skipped with a warning, never widened to fit.
 * A new delegation hands the delegate the delegator's authority, so the
 * privilege classifier reads these in the projection and a widening file
 * waits for a checker before this runs for real.
 */
export async function applyDelegations(
  tx: pg.PoolClient,
  delegations: readonly ConfigDelegation[],
  createdBy: string,
  record: RecordChange<'delegation'>,
  warnings: string[],
): Promise<void> {
  if (delegations.length === 0) return;
  const refs = await travelRefs(tx);
  const shared = new Set<string>(
    (await tx.query(
      `SELECT lower(a.email) AS delegator, lower(b.email) AS delegate
         FROM user_sites x JOIN user_sites y ON y.site_id = x.site_id
         JOIN sites s ON s.id = x.site_id AND NOT s.is_demo
         JOIN users a ON a.id = x.user_id JOIN users b ON b.id = y.user_id`,
    )).rows.map((x) => `${x.delegator as string}>${x.delegate as string}`),
  );
  const held = new Set<string>(
    (await tx.query(
      `SELECT lower(a.email) AS delegator_email, lower(b.email) AS delegate_email,
              d.starts_at, d.ends_at,
              CASE WHEN d.doc_type_ids IS NULL THEN NULL
                   ELSE (SELECT array_agg(t.code ORDER BY t.code) FROM document_types t
                          WHERE t.id = ANY(d.doc_type_ids)) END AS type_codes
         FROM delegations d
         JOIN users a ON a.id = d.delegator_id JOIN users b ON b.id = d.delegate_id
        WHERE d.origin = 'manual' AND d.document_id IS NULL
        AND (d.doc_type_ids IS NULL OR (SELECT count(*) FROM document_types t
              WHERE t.id = ANY(d.doc_type_ids)) = cardinality(d.doc_type_ids))`,
    )).rows.map((x) => delegationKey({
      delegatorEmail: x.delegator_email as string,
      delegateEmail: x.delegate_email as string,
      startsAt: (x.starts_at as Date).toISOString(),
      endsAt: (x.ends_at as Date).toISOString(),
      typeCodes: (x.type_codes as string[] | null) ?? null,
    })),
  );
  const now = Date.now();
  for (const delegation of delegations) {
    const key = delegationKey(delegation);
    const skip = (warning: string, reason: string): void => {
      warnings.push(warning);
      record('delegation', key, 'skipped', { reason });
    };
    if (Date.parse(delegation.endsAt) <= now) {
      skip(`Delegation ${key} skipped: it has already ended`, 'already ended');
      continue;
    }
    const delegatorId = refs.userIdByEmail.get(delegation.delegatorEmail);
    const delegateId = refs.userIdByEmail.get(delegation.delegateEmail);
    if (!delegatorId || !delegateId) {
      const missing = !delegatorId ? delegation.delegatorEmail : delegation.delegateEmail;
      skip(`Delegation ${key} skipped: this installation has no account ${missing}`, 'unknown account');
      continue;
    }
    if (!shared.has(`${delegation.delegatorEmail}>${delegation.delegateEmail}`)) {
      skip(`Delegation ${key} skipped: the two people share no factory here`, 'no shared factory');
      continue;
    }
    const typeIds = delegation.typeCodes?.map((code) => refs.typeIdByCode.get(code));
    if (typeIds?.some((id) => id === undefined)) {
      const missing = delegation.typeCodes!.find((code) => !refs.typeIdByCode.has(code));
      skip(`Delegation ${key} skipped: the file has no document type ${missing}`, 'unknown type');
      continue;
    }
    if (held.has(key)) {
      record('delegation', key, 'unchanged');
      continue;
    }
    await tx.query(
      // A copied delegation was accepted where it came from; landing it pending would ask the delegate
      // to accept something they already accepted, and leave the copied installation without a deputy.
      `INSERT INTO delegations (delegator_id, delegate_id, starts_at, ends_at, doc_type_ids, created_by, origin, accepted_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'manual', now())`,
      [delegatorId, delegateId, delegation.startsAt, delegation.endsAt, typeIds ?? null, createdBy],
    );
    if (Date.parse(delegation.startsAt) <= now) {
      await tx.query(
        `INSERT INTO notifications (user_id, document_id, event, payload) VALUES ($1, NULL, 'delegation_started', $2::jsonb)`,
        [delegateId, JSON.stringify({ endsAt: delegation.endsAt })],
      );
    }
    held.add(key);
    record('delegation', key, 'created');
  }
}
