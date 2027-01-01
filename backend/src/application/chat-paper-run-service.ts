import type pg from 'pg';
import { forbidden, forbiddenBecause, notFound } from '../shared/errors.js';
import type { Principal } from '../domain/authorization.js';
import type { DocumentRepository } from '../infrastructure/repositories/document-repository.js';
import type { DmRepository } from '../infrastructure/repositories/dm-repository.js';
import type { DocumentLifecycleService } from './document-lifecycle-service.js';
import { canOpenDocument } from './document-visibility.js';

/**
 * "Run it through a cycle once" on a paper received in a chat (his section 14, and his decision on it):
 * a NEW paper of the same type on the same cycle, filled from the received one, sent to walk the cycle.
 * The received paper is never reopened, and the new paper belongs to the person who ran it.
 */
export class ChatPaperRunService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly docs: DocumentRepository,
    private readonly dms: DmRepository,
    private readonly lifecycle: DocumentLifecycleService,
  ) {}

  /** The action is on a paper the chat actually carries, not on any paper this person can name. */
  private async carriedBy(conversationId: string, documentId: string): Promise<boolean> {
    const r = await this.pool.query(
      'SELECT 1 FROM dm_messages WHERE conversation_id = $1 AND document_id = $2 LIMIT 1',
      [conversationId, documentId],
    );
    return (r.rowCount ?? 0) > 0;
  }

  async rerun(p: Principal, conversationId: string, documentId: string): Promise<{ id: string; number: string | null }> {
    if (!(await this.dms.isParticipant(this.pool, conversationId, p.id))) throw forbidden('Not a participant');
    if (!(await this.carriedBy(conversationId, documentId))) throw notFound('Paper not found');
    const source = await this.docs.detail(this.pool, documentId);
    if (!source) throw notFound('Paper not found');
    if (!(await canOpenDocument(this.pool, this.docs, p, source))) throw forbiddenBecause('no_document_access', 'No access to this paper');
    // The new paper is a draft of the same type, at the same location, carrying what the received one
    // carried. Creating and submitting it are the ordinary paths, so every rule about who may raise a
    // paper in that location still applies to the person pressing the button.
    const draft = await this.lifecycle.createDraft(p, {
      typeCode: source.typeCode,
      siteId: source.siteId,
      summary: source.summary,
      amount: source.amount,
      currency: source.currency,
      payload: source.payload,
    });
    await this.lifecycle.submit(p, draft.id, draft.version);
    return { id: draft.id, number: draft.number ?? null };
  }
}
