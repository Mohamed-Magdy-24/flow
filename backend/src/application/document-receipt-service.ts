import type pg from 'pg';
import { forbidden, notFound } from '../shared/errors.js';
import { canView, hasSiteAccess, type Principal } from '../domain/authorization.js';
import { can } from '../domain/capabilities.js';
import type { DocumentRepository } from '../infrastructure/repositories/document-repository.js';
import type { DocumentOpenRepository, OpenReceipt } from '../infrastructure/repositories/document-open-repository.js';

/**
 * Opened receipts. When the GM, the CFO or a member of the finance team opens a paper, that open
 * is recorded once per person and shown to the other two, so a paper that sat unread is visible as
 * such rather than assumed.
 */
export class DocumentReceiptService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly docs: DocumentRepository,
    private readonly opens: DocumentOpenRepository,
  ) {}

  /**
   * Records the open for the accounts that keep these receipts. A read that the account was
   * already allowed to make never fails because of its receipt: anything else is left untouched.
   */
  async recordOpen(p: Principal, documentId: string): Promise<void> {
    if (!can(p, 'documents.openReceipts')) return;
    const doc = await this.docs.detail(this.pool, documentId);
    if (!doc || !hasSiteAccess(p, doc.siteId) || !canView(p, doc)) return;
    await this.opens.record(this.pool, documentId, p.id);
  }

  /** Who opened the paper and when, for the accounts that share the receipts. */
  async list(p: Principal, documentId: string): Promise<{ items: OpenReceipt[] }> {
    if (!can(p, 'documents.openReceipts')) throw forbidden('Opened receipts are not visible to your account');
    const doc = await this.docs.detail(this.pool, documentId);
    if (!doc) throw notFound('Document not found');
    if (!hasSiteAccess(p, doc.siteId) || !canView(p, doc)) throw notFound('Document not found');
    return { items: await this.opens.list(this.pool, documentId) };
  }
}
