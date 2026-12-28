import type pg from 'pg';
import type { PaperFacts } from '../domain/rules/condition.js';
import { can } from '../domain/capabilities.js';
import { forbidden, invalid, notFound } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { type Principal } from '../domain/authorization.js';
import type { ChatRepository, ChatMessageRow } from '../infrastructure/repositories/chat-repository.js';
import type { AttachmentRepository } from '../infrastructure/repositories/attachment-repository.js';
import type { DocumentRepository } from '../infrastructure/repositories/document-repository.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';
import { canOpenDocument } from './document-visibility.js';


export class ChatService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly docs: DocumentRepository,
    private readonly chat: ChatRepository,
    private readonly attachments: AttachmentRepository,
    private readonly audit: AuditRepository,
    private readonly notifications: NotificationRepository,
    private readonly users: UserRepository,
    private readonly editWindowMinutes: number,
  ) {}

  private async requireOpenDoc(p: Principal, documentId: string) {
    const doc = await this.docs.detail(this.pool, documentId);
    if (!doc) throw notFound('Document not found');
    // A paper out of reach answers 404, never 403: a 403 would confirm the paper exists for any id
    // someone tries, which turns this endpoint into an enumeration oracle.
    if (!(await canOpenDocument(this.pool, this.docs, p, doc))) throw notFound('Document not found');
    return doc;
  }

  async list(p: Principal, documentId: string): Promise<ChatMessageRow[]> {
    await this.requireOpenDoc(p, documentId);
    return this.chat.listByDocument(this.pool, documentId, can(p, 'communication.moderate'));
  }

  async post(p: Principal, documentId: string, body: string, attachmentId: string | undefined, mentionUserIds: string[] = []): Promise<ChatMessageRow> {
    const text = body.trim();
    if (!text && !attachmentId) throw invalid('Message needs text or an attachment');
    if (text.length > 4000) throw invalid('Message is too long');
    const doc = await this.requireOpenDoc(p, documentId);
    if (!can(p, 'communication.chat', doc.siteId, { id: doc.id, siteId: doc.siteId, departmentId: doc.departmentId ?? null, documentTypeId: doc.docTypeId, status: doc.status, creatorId: doc.creatorId, amount: doc.amount === null || doc.amount === undefined ? null : Number(doc.amount), stepNo: doc.currentStep ?? null } satisfies PaperFacts)) throw forbidden('Chat is not allowed for your account');
    if (attachmentId) {
      const att = await this.attachments.find(this.pool, attachmentId);
      if (!att || att.documentId !== documentId) throw invalid('Attachment does not belong to this document');
    }
    // A mention (#38) names a person on this paper and tells them so. It
    // must never become a way to leak a paper: someone who may not open it
    // cannot be mentioned on it, and the refusal says no more than that.
    const mentions = [...new Set(mentionUserIds)].filter((id) => id !== p.id);
    if (mentions.length > 10) throw invalid('Too many mentions in one message');
    for (const userId of mentions) {
      const principal = await this.users.loadPrincipal(this.pool, userId);
      if (!principal || !(await canOpenDocument(this.pool, this.docs, principal, doc))) {
        throw invalid('A mentioned person cannot open this paper', { mentions: 'cannot_open' });
      }
    }
    return withTransaction(this.pool, async (tx) => {
      const inserted = await this.chat.insert(tx, { documentId, authorId: p.id, body: text, attachmentId: attachmentId ?? null });
      await this.chat.addMentions(tx, inserted.id, mentions);
      const prior = await this.docs.priorApproverIds(tx, documentId, doc.revision);
      const mentioned = new Set(mentions);
      const recipients = [...new Set([doc.creatorId, ...prior])].filter((id) => id !== p.id && !mentioned.has(id));
      await this.notifications.insertMany(tx, [
        ...recipients.map((userId) => ({ userId, documentId, event: 'chat_message', payload: { author: p.id } })),
        ...mentions.map((userId) => ({ userId, documentId, event: 'chat_mention', payload: { author: p.id, messageId: inserted.id } })),
      ]);
      await this.audit.append(tx, { actorId: p.id, entity: 'chat_message', entityId: inserted.id, action: 'post', before: null, after: { documentId, mentions } });
      return (await this.chat.find(tx, inserted.id)) ?? inserted;
    });
  }

  async edit(p: Principal, messageId: string, body: string): Promise<void> {
    const text = body.trim();
    if (!text) throw invalid('Message text is required');
    if (text.length > 4000) throw invalid('Message is too long');
    const msg = await this.chat.find(this.pool, messageId);
    if (!msg || msg.hiddenAt) throw notFound('Message not found');
    if (msg.authorId !== p.id) throw forbidden('Only the author can edit a message');
    const ageMs = Date.now() - new Date(msg.createdAt).getTime();
    if (ageMs > this.editWindowMinutes * 60_000) throw forbidden('The edit window has closed');
    await withTransaction(this.pool, async (tx) => {
      await this.chat.edit(tx, messageId, text);
      await this.audit.append(tx, { actorId: p.id, entity: 'chat_message', entityId: messageId, action: 'edit', before: { body: msg.body }, after: { body: text } });
    });
  }

  async hide(p: Principal, messageId: string): Promise<void> {
    if (!can(p, 'communication.moderate')) throw forbidden('Only moderators can hide messages');
    const msg = await this.chat.find(this.pool, messageId);
    if (!msg || msg.hiddenAt) throw notFound('Message not found');
    await withTransaction(this.pool, async (tx) => {
      await this.chat.hide(tx, messageId, p.id);
      await this.audit.append(tx, { actorId: p.id, entity: 'chat_message', entityId: messageId, action: 'hide', before: { hidden: false, documentId: msg.documentId }, after: { hidden: true, documentId: msg.documentId } });
    });
  }
}
