import type pg from 'pg';
import {
  HeadersUnsealableError,
  maskAllHeaders,
  openSealedHeaders,
  type HeaderMap,
  type HeaderSealer,
  type SealedHeadersRow,
} from '../domain/sealed-headers.js';

/**
 * The database half of header sealing (migration 122): resolving an
 * accessor row into the plaintext map a call path sends, sealing a
 * legacy plaintext row into place on first touch, and the system sweep
 * that migrates legacy rows nobody has touched since the upgrade.
 * Table names come from a closed union, never from input.
 */
export type SealedHeadersTable = 'integration_endpoints' | 'integration_sources';

function accessorFor(table: SealedHeadersTable): string {
  switch (table) {
    case 'integration_endpoints':
      return 'flow_endpoint_headers_sealed';
    case 'integration_sources':
      return 'flow_source_headers_sealed';
  }
}

type Queryable = Pick<pg.Pool, 'query'>;

/** Seals one legacy row in place; a racing sealer winning is not an error. */
async function sealLegacyRow(
  pool: Queryable,
  sealer: HeaderSealer,
  table: SealedHeadersTable,
  id: string,
  plain: HeaderMap,
): Promise<void> {
  if (!sealer.available) throw new HeadersUnsealableError();
  // Definer function: the already-sealed guard reads headers_cipher,
  // which flow_app may not SELECT (migration 122).
  await pool.query('SELECT flow_seal_legacy_headers($1, $2, $3::jsonb, $4)', [
    table, id, JSON.stringify(maskAllHeaders(plain)), sealer.seal(JSON.stringify(plain)),
  ]);
}

/**
 * Plaintext headers for a call path, from an accessor row already read
 * beside the endpoint/source. Legacy plaintext is sealed before it is
 * used; an unopenable cipher or denied accessor throws (fail-closed),
 * so a call never goes out silently missing its credentials.
 */
export async function resolveSealedHeaders(
  pool: Queryable,
  sealer: HeaderSealer,
  table: SealedHeadersTable,
  id: string,
  row: SealedHeadersRow | null | undefined,
): Promise<HeaderMap> {
  const opened = openSealedHeaders(sealer, row);
  if (opened.legacy) await sealLegacyRow(pool, sealer, table, id, opened.headers);
  return opened.headers;
}

/**
 * Migrates legacy plaintext rows (pre-122) in bounded batches. System
 * context only: the definer function that lists them refuses anyone
 * else, and each row is then read through its own accessor, so the
 * sweep gets no reach the call paths do not already have. Returns how
 * many rows were sealed; a row that cannot be sealed (no key) is left
 * for the next sweep and counted nowhere, never dropped.
 */
export async function sweepLegacyHeaders(
  pool: Queryable,
  sealer: HeaderSealer,
  limit = 100,
): Promise<number> {
  if (!sealer.available) return 0;
  const due = await pool.query<{ kind: SealedHeadersTable; id: string }>(
    'SELECT kind, id FROM flow_legacy_header_rows($1)',
    [limit],
  );
  let sealed = 0;
  for (const row of due.rows) {
    const table = row.kind === 'integration_sources' ? 'integration_sources' : 'integration_endpoints';
    const got = await pool.query<{ sealed: SealedHeadersRow | null }>(
      `SELECT ${accessorFor(table)}($1) AS sealed`,
      [row.id],
    );
    const opened = openSealedHeaders(sealer, got.rows[0]?.sealed);
    if (!opened.legacy) continue;
    await sealLegacyRow(pool, sealer, table, row.id, opened.headers);
    sealed += 1;
  }
  return sealed;
}
