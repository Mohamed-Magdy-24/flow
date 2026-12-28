import type pg from 'pg';
import {
  savedFilterKey, savedFilterShareKey,
  type ConfigSavedFilter, type ConfigSavedFilterShare,
} from '../domain/configuration-file.js';
import type { DocumentFilterParams } from '../domain/document-filters.js';
import { paramsIn, paramsOut, shareSubject, sortKeys } from './configuration-saved-filter-params.js';
import { travelRefs, type RecordChange } from './configuration-travel-refs.js';

/**
 * The saved filters (#59), so a copied installation keeps each person's
 * named filter sets and who they shared them with. The filters that name
 * a person or a factory travel by email and factory code; a filter naming
 * a person or factory that is gone, or the demo tenant, stays behind
 * whole rather than travelling with a name that points at nothing.
 */
export async function exportSavedFilters(pool: pg.Pool): Promise<ConfigSavedFilter[]> {
  const [filters, shares, users, sites] = await Promise.all([
    pool.query(
      `SELECT f.id, lower(u.email) AS owner_email, f.name, f.params
         FROM saved_filters f JOIN users u ON u.id = f.user_id AND u.status = 'active'
        ORDER BY lower(u.email), f.name`,
    ),
    pool.query(
      `SELECT sh.saved_filter_id, sh.subject_kind, lower(u.email) AS email,
              sh.subject_role AS role_code, s.code AS site_code, s.is_demo
         FROM saved_filter_shares sh
         LEFT JOIN users u ON u.id = sh.subject_user_id
         LEFT JOIN sites s ON s.id = sh.subject_site_id
        WHERE sh.revoked_at IS NULL
        ORDER BY sh.subject_kind, lower(u.email), sh.subject_role, s.code`,
    ),
    pool.query('SELECT id, lower(email) AS email FROM users'),
    pool.query('SELECT id, code, is_demo FROM sites'),
  ]);
  const emailById = new Map(users.rows.map((x) => [x.id as string, x.email as string]));
  const siteById = new Map(sites.rows.map((x) => [x.id as string, x]));
  const sharesByFilter = new Map<string, ConfigSavedFilterShare[]>();
  for (const x of shares.rows) {
    if (x.is_demo) continue;
    const share: ConfigSavedFilterShare = {
      subjectKind: x.subject_kind as ConfigSavedFilterShare['subjectKind'],
      email: (x.email as string | null) ?? null,
      roleCode: (x.role_code as string | null) ?? null,
      siteCode: (x.site_code as string | null) ?? null,
    };
    const list = sharesByFilter.get(x.saved_filter_id as string) ?? [];
    list.push(share);
    sharesByFilter.set(x.saved_filter_id as string, list);
  }
  const out: ConfigSavedFilter[] = [];
  for (const x of filters.rows) {
    const params = paramsOut((x.params ?? {}) as DocumentFilterParams, emailById, siteById);
    if (!params) continue;
    out.push({
      ownerEmail: x.owner_email as string,
      name: x.name as string,
      params,
      shares: sharesByFilter.get(x.id as string) ?? [],
    });
  }
  return out;
}

/**
 * Lands the file's saved filters after the accounts they name. Additive:
 * a filter the file does not mention is left standing, and one already
 * here under the owner's same name is never overwritten — if it holds
 * different filters it is skipped with a warning, so an import cannot
 * quietly rewrite a person's own set. Shares land additively on a filter
 * that is here; a share naming a person, role or factory this
 * installation does not have is skipped with a warning. A saved filter
 * grants no document access, so it is neutral to the privilege
 * classifier.
 */
export async function applySavedFilters(
  tx: pg.PoolClient,
  filters: readonly ConfigSavedFilter[],
  sharedBy: string,
  record: RecordChange<'saved_filter'>,
  warnings: string[],
): Promise<void> {
  if (filters.length === 0) return;
  const refs = await travelRefs(tx);
  const roles = new Set<string>((await tx.query('SELECT code FROM roles')).rows.map((x) => x.code as string));
  const existing = new Map<string, { id: string; params: DocumentFilterParams }>(
    (await tx.query(
      `SELECT f.id, lower(u.email) AS owner_email, f.name, f.params
         FROM saved_filters f JOIN users u ON u.id = f.user_id`,
    )).rows.map((x) => [`${x.owner_email as string} ${x.name as string}`,
      { id: x.id as string, params: (x.params ?? {}) as DocumentFilterParams }]),
  );
  for (const filter of filters) {
    const key = savedFilterKey(filter);
    const skip = (warning: string, reason: string): void => {
      warnings.push(warning);
      record('saved_filter', key, 'skipped', { reason });
    };
    const ownerId = refs.userIdByEmail.get(filter.ownerEmail);
    if (!ownerId) {
      skip(`Saved filter ${key} skipped: this installation has no account ${filter.ownerEmail}`, 'unknown account');
      continue;
    }
    const read = paramsIn(filter.params, refs);
    if ('missing' in read) {
      skip(`Saved filter ${key} skipped: this installation has no ${read.missing}`, 'unknown name in filter');
      continue;
    }
    let current = existing.get(key);
    if (current && JSON.stringify(sortKeys(current.params)) !== JSON.stringify(sortKeys(read.params))) {
      skip(`Saved filter ${key} skipped: a filter of that name here holds different filters`, 'name held');
      continue;
    }
    if (!current) {
      const made = await tx.query(
        'INSERT INTO saved_filters (user_id, name, params) VALUES ($1, $2, $3) RETURNING id',
        [ownerId, filter.name, JSON.stringify(read.params)],
      );
      current = { id: made.rows[0].id as string, params: read.params };
      existing.set(key, current);
      record('saved_filter', key, 'created');
    } else {
      record('saved_filter', key, 'unchanged');
    }
    for (const share of filter.shares) {
      const shareKey = `${key} shared ${savedFilterShareKey(share)}`;
      const subject = shareSubject(share, refs, roles);
      if (!subject) {
        warnings.push(`Saved filter ${shareKey} skipped: this installation has no such subject`);
        record('saved_filter', shareKey, 'skipped', { reason: 'unknown share subject' });
        continue;
      }
      const landed = await tx.query(
        `INSERT INTO saved_filter_shares (saved_filter_id, subject_kind, subject_user_id, subject_role, subject_site_id, shared_by_user_id)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (saved_filter_id, subject_kind,
           COALESCE(subject_user_id, '00000000-0000-0000-0000-000000000000'::uuid),
           COALESCE(subject_role, ''),
           COALESCE(subject_site_id, '00000000-0000-0000-0000-000000000000'::uuid))
           WHERE revoked_at IS NULL
         DO NOTHING RETURNING id`,
        [current.id, share.subjectKind, subject.userId, subject.role, subject.siteId, sharedBy],
      );
      record('saved_filter', shareKey, landed.rows.length ? 'created' : 'unchanged');
    }
  }
}

