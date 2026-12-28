import type pg from 'pg';
import type { ConfigEtaTaxCode } from '../domain/configuration-file.js';
import type { TransferChange } from '../infrastructure/repositories/config-transfer-repository.js';

type RecordChange = (
  entity: 'eta_tax_code',
  key: string,
  action: TransferChange['action'],
  detail?: { [key: string]: unknown },
) => void;

const keyOf = (code: Pick<ConfigEtaTaxCode, 'siteCode' | 'code' | 'subtype'>): string =>
  `${code.siteCode}/${code.code}${code.subtype ? `/${code.subtype}` : ''}`;

/**
 * The ETA tax codes each factory invoices with (#59), so a copied
 * installation keeps the rates and names an administrator set. The
 * issuer profile never travels: it names the taxpayer and carries the
 * sealed client secret, and a file must not move either.
 */
export async function exportEtaTaxCodes(pool: pg.Pool): Promise<ConfigEtaTaxCode[]> {
  const rows = await pool.query(
    `SELECT s.code AS site_code, t.code, t.subtype, t.name_en, t.name_ar, t.rate, t.active
       FROM eta_tax_codes t JOIN sites s ON s.id = t.site_id
      WHERE NOT s.is_demo ORDER BY s.code, t.code, t.subtype`,
  );
  return rows.rows.map((x) => ({
    siteCode: x.site_code as string,
    code: x.code as string,
    subtype: x.subtype as string,
    nameEn: x.name_en as string,
    nameAr: x.name_ar as string,
    rate: Number(x.rate),
    active: x.active as boolean,
  }));
}

/**
 * Lands the file's tax codes on the factories it names. A code for a
 * factory the file does not bring and this installation does not have
 * is skipped with a warning, never invented; codes the file does not
 * mention are left exactly as they stand.
 */
export async function applyEtaTaxCodes(
  tx: pg.PoolClient,
  codes: readonly ConfigEtaTaxCode[],
  factories: Map<string, { id: string }>,
  record: RecordChange,
  warnings: string[],
): Promise<void> {
  if (codes.length === 0) return;
  const existing = new Map<string, ConfigEtaTaxCode & { siteId: string }>();
  const rows = await tx.query(
    `SELECT t.site_id, s.code AS site_code, t.code, t.subtype, t.name_en, t.name_ar, t.rate, t.active
       FROM eta_tax_codes t JOIN sites s ON s.id = t.site_id`,
  );
  for (const x of rows.rows) {
    const row = {
      siteId: x.site_id as string,
      siteCode: x.site_code as string,
      code: x.code as string,
      subtype: x.subtype as string,
      nameEn: x.name_en as string,
      nameAr: x.name_ar as string,
      rate: Number(x.rate),
      active: x.active as boolean,
    };
    existing.set(keyOf(row), row);
  }
  for (const code of codes) {
    const key = keyOf(code);
    const factory = factories.get(code.siteCode);
    if (!factory) {
      warnings.push(`ETA tax code ${key} skipped: the file has no factory ${code.siteCode}`);
      record('eta_tax_code', key, 'skipped', { reason: 'unknown factory' });
      continue;
    }
    const current = existing.get(key);
    if (!current) {
      await tx.query(
        'INSERT INTO eta_tax_codes (site_id, code, subtype, name_en, name_ar, rate, active) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        [factory.id, code.code, code.subtype, code.nameEn, code.nameAr, code.rate, code.active],
      );
      record('eta_tax_code', key, 'created');
      continue;
    }
    if (
      current.nameEn !== code.nameEn || current.nameAr !== code.nameAr ||
      current.rate !== code.rate || current.active !== code.active
    ) {
      await tx.query(
        `UPDATE eta_tax_codes SET name_en = $4, name_ar = $5, rate = $6, active = $7, updated_at = now()
          WHERE site_id = $1 AND code = $2 AND subtype = $3`,
        [factory.id, code.code, code.subtype, code.nameEn, code.nameAr, code.rate, code.active],
      );
      record('eta_tax_code', key, 'updated', { from: current.rate, to: code.rate });
      continue;
    }
    record('eta_tax_code', key, 'unchanged');
  }
}
