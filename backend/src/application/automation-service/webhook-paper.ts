import type pg from 'pg';
import { invalid } from '../../shared/errors.js';

/**
 * The paper a webhook payload names, by `documentId` or by `documentNumber` (his decision). That paper
 * becomes the run's paper. A payload naming a paper that does not exist is refused here, where the caller
 * can see it, rather than leaving a run pointing at nothing.
 */
export async function paperFromWebhookBody(pool: pg.Pool, body: {[key: string]: unknown}): Promise<string | null> {
  const id = typeof body.documentId === 'string' ? body.documentId : '';
  const number = typeof body.documentNumber === 'string' ? body.documentNumber : '';
  if (!id && !number) return null;
  const r = await pool.query(
    "SELECT id FROM documents WHERE ($1::uuid IS NOT NULL AND id = $1::uuid) OR ($2 <> '' AND number = $2) LIMIT 1",
    [id || null, number],
  );
  const found = (r.rows[0] as { id: string } | undefined)?.id;
  if (!found) throw invalid('The payload names a paper that does not exist', { documentId: 'unknown' });
  return found;
}
