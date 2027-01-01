import type pg from 'pg';
import { forbiddenBecause, invalid } from '../shared/errors.js';
import { deniedSiteIds, hasSiteAccess, type Principal } from '../domain/authorization.js';
import { can } from '../domain/capabilities.js';
import { maySeeAmount } from '../domain/rules/fields.js';
import type { DocumentRepository } from '../infrastructure/repositories/document-repository.js';

export type SearchMatch = 'number' | 'summary' | 'amount' | 'person' | 'attachment';

export interface GlobalSearchItem {
  id: string;
  number: string | null;
  summary: string;
  status: string;
  currentStep: number | null;
  typeCode: string;
  typeNameEn: string;
  typeNameAr: string;
  siteId: string;
  siteCode: string;
  /** Absent when field rules withhold the amount from this account. */
  amount?: string | null;
  currency: string | null;
  creatorName: string;
  updatedAt: string;
  matchedOn: SearchMatch[];
  attachmentName: string | null;
}

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** A typed amount, in Latin or Arabic digits, with grouping commas; null when the text is not an amount. */
export function parseSearchAmount(q: string): string | null {
  const latin = q.replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit))).replace(/[,\s]/g, '');
  return /^\d+(\.\d{1,2})?$/.test(latin) ? latin : null;
}

const escapeLike = (text: string): string => text.replace(/[\\%_]/g, '\\$&');

/**
 * Global instant search (#28): one box over paper number, summary, amount,
 * creator and attachment name. The result set is exactly the papers this
 * account may open — the list visibility clause (own, department, site scope,
 * current holder, stage matrix) plus shares — so search can never name a
 * paper the paper screen would refuse. Amount and creator matches obey the
 * same field/creator gates as the list filters, so neither becomes an oracle
 * for a value the account may not see.
 */
export class GlobalSearchService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly docs: DocumentRepository,
  ) {}

  async search(p: Principal, rawQuery: string, limit: number, activeSiteId?: string): Promise<{ items: GlobalSearchItem[] }> {
    const q = rawQuery.trim();
    if (q.length < 2 || q.length > 80) throw invalid('Search needs 2 to 80 characters', { q: 'length' });
    if (activeSiteId && !hasSiteAccess(p, activeSiteId)) throw forbiddenBecause('no_location_access', 'No access to this factory');

    const holderIds = (await this.docs.holderRows(this.pool, p, { activeSiteId })).map((row) => row.id);
    const params: unknown[] = [];
    const visible = this.docs.visibility(p, params, holderIds);
    params.push(p.id);
    const me = params.length;
    const denied = deniedSiteIds(p);
    let shareClause = `EXISTS (SELECT 1 FROM document_shares ds WHERE ds.document_id = d.id AND ds.user_id = $${me}) AND d.status <> 'DRAFT'`;
    if (denied.length > 0) {
      params.push(denied);
      shareClause += ` AND NOT (d.site_id = ANY($${params.length}::uuid[]))`;
    }

    params.push(`%${escapeLike(q)}%`);
    const pattern = params.length;
    const amount = parseSearchAmount(q);
    const amountDenied = p.rules.some(
      (rule) =>
        rule.effect === 'deny' &&
        (rule.action === 'documents.viewAmount' || (rule.action === 'documents.viewField' && rule.resource.name === 'amount')),
    );
    let amountClause = 'FALSE';
    if (amount !== null && !amountDenied) {
      params.push(amount);
      amountClause = `d.amount = $${params.length}::numeric`;
    }
    // Creator-name matching is a question about a person: only accounts that
    // may see creators (or the creator themselves) may ask it.
    const personClause = can(p, 'documents.viewCreator')
      ? `u.full_name ILIKE $${pattern}`
      : `(d.creator_id = $${me} AND u.full_name ILIKE $${pattern})`;

    let siteClause = '';
    if (activeSiteId) {
      params.push(activeSiteId);
      siteClause = ` AND d.site_id = $${params.length}`;
    }
    params.push(q);
    const exact = params.length;
    params.push(`${escapeLike(q)}%`);
    const prefix = params.length;
    params.push(limit);
    const rows = (
      await this.pool.query(
        `SELECT d.id, d.number, d.summary, d.status, d.current_step, d.site_id, d.department_id,
                d.doc_type_id, d.creator_id, d.amount, d.currency, d.updated_at,
                t.code AS type_code, t.name_en AS type_name_en, t.name_ar AS type_name_ar,
                s.code AS site_code, u.full_name AS creator_name,
                (d.number ILIKE $${pattern}) AS match_number,
                (d.summary ILIKE $${pattern}) AS match_summary,
                (${amountClause}) AS match_amount,
                (${personClause}) AS match_person,
                att.file_name AS attachment_name
         FROM documents d
         JOIN document_types t ON t.id = d.doc_type_id
         JOIN sites s ON s.id = d.site_id
         JOIN users u ON u.id = d.creator_id
         LEFT JOIN LATERAL (
           SELECT a.file_name FROM attachments a
           WHERE a.document_id = d.id AND a.file_name ILIKE $${pattern}
           ORDER BY a.created_at LIMIT 1
         ) att ON true
         WHERE (${visible} OR (${shareClause}))${siteClause}
           AND (d.number ILIKE $${pattern} OR d.summary ILIKE $${pattern}
                OR (${amountClause}) OR (${personClause}) OR att.file_name IS NOT NULL)
         ORDER BY (lower(d.number) = lower($${exact})) DESC,
                  (d.number ILIKE $${prefix}) DESC, d.updated_at DESC, d.id
         LIMIT $${params.length}`,
        params,
      )
    ).rows;

    const showCreator = can(p, 'documents.viewCreator');
    const items = rows.map((row): GlobalSearchItem => {
      const matchedOn: SearchMatch[] = [];
      if (row.match_number) matchedOn.push('number');
      if (row.match_summary) matchedOn.push('summary');
      if (row.match_amount) matchedOn.push('amount');
      if (row.match_person) matchedOn.push('person');
      if (row.attachment_name) matchedOn.push('attachment');
      const amountVisible = maySeeAmount(p, {
        siteId: row.site_id as string,
        departmentId: (row.department_id as string | null) ?? null,
        documentTypeId: row.doc_type_id as string,
        paperId: row.id as string,
        paper: {
          id: row.id as string,
          siteId: row.site_id as string,
          departmentId: (row.department_id as string | null) ?? null,
          documentTypeId: row.doc_type_id as string,
          status: row.status as string,
          creatorId: row.creator_id as string,
          amount: row.amount === null ? null : Number(row.amount),
          stepNo: (row.current_step as number | null) ?? null,
        },
      });
      return {
        id: row.id as string,
        number: (row.number as string | null) ?? null,
        summary: row.summary as string,
        status: row.status as string,
        currentStep: (row.current_step as number | null) ?? null,
        typeCode: row.type_code as string,
        typeNameEn: row.type_name_en as string,
        typeNameAr: row.type_name_ar as string,
        siteId: row.site_id as string,
        siteCode: row.site_code as string,
        ...(amountVisible ? { amount: (row.amount as string | null) ?? null } : {}),
        currency: (row.currency as string | null) ?? null,
        creatorName: showCreator || row.creator_id === p.id ? (row.creator_name as string) : '',
        updatedAt: new Date(row.updated_at as string).toISOString(),
        matchedOn,
        attachmentName: (row.attachment_name as string | null) ?? null,
      };
    });
    return { items };
  }
}
