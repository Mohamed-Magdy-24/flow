import type pg from 'pg';
import { forbidden } from '../shared/errors.js';
import { holdsPaperRight, PAPER_PERMISSION } from '../domain/paper-permissions.js';
import type { Principal } from '../domain/authorization.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { DocumentReadService } from './document-read-service.js';

/** A paper taken out of the system: a soft copy on screen, or a hard copy from the browser. */
export type PrintCopy = 'soft' | 'hard';

export interface PrintRecord {
  id: string;
  userId: string;
  userName: string;
  siteCode: string;
  copy: PrintCopy;
  printedAt: string;
}

/**
 * The printable sheet and the record of every print. The permission that allows both is the
 * per-person papers.print right for the factory the paper belongs to (migration 049), so who may
 * print is configuration, not a role baked into the code.
 */
export class PrintService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly documents: DocumentReadService,
    private readonly audit: AuditRepository,
  ) {}

  /** The clean printable sheet: everything on the paper, the approvals and their signatures. */
  async sheet(p: Principal, id: string) {
    return this.documents.printSheet(p, id);
  }

  /** Records that the paper was taken out, and by whom. */
  async record(p: Principal, id: string, copy: PrintCopy): Promise<{ id: string }> {
    const doc = await this.documents.detail(p, id);
    if (!holdsPaperRight(p, PAPER_PERMISSION.print, doc.siteId)) throw forbidden('Printing is not allowed for your account in this factory');
    const r = await this.pool.query(
      'INSERT INTO document_prints (document_id, user_id, site_id, copy) VALUES ($1,$2,$3,$4) RETURNING id',
      [id, p.id, doc.siteId, copy],
    );
    await this.audit.append(this.pool, {
      actorId: p.id, entity: 'document', entityId: id, action: 'printed', before: null, after: { copy },
    });
    return { id: r.rows[0].id as string };
  }

  /** Who printed this paper and when, for anyone who can open the document. */
  async history(p: Principal, id: string): Promise<PrintRecord[]> {
    await this.documents.detail(p, id);
    const r = await this.pool.query(
      `SELECT pr.id, pr.user_id, u.full_name, s.code AS site_code, pr.copy, pr.printed_at
       FROM document_prints pr
       JOIN users u ON u.id = pr.user_id
       JOIN sites s ON s.id = pr.site_id
       WHERE pr.document_id = $1
       ORDER BY pr.printed_at DESC
       LIMIT 100`,
      [id],
    );
    return r.rows.map((x) => ({
      id: x.id as string,
      userId: x.user_id as string,
      userName: x.full_name as string,
      siteCode: x.site_code as string,
      copy: x.copy as PrintCopy,
      printedAt: (x.printed_at as Date).toISOString(),
    }));
  }
}
