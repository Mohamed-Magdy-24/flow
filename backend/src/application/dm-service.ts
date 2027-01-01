import { can } from '../domain/capabilities.js';
import { RoleRepository } from '../infrastructure/repositories/role-repository.js';
import type pg from 'pg';
import { forbidden, forbiddenBecause, invalid, notFound } from '../shared/errors.js';
import { type Principal } from '../domain/authorization.js';
import type { DmRepository, DmContactRow, DmConversationRow, DmMessageRow } from '../infrastructure/repositories/dm-repository.js';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';
import type { DocumentRepository } from '../infrastructure/repositories/document-repository.js';
import { canOpenDocument } from './document-visibility.js';

/** Characters of a DM shown in the notification preview. */
const NOTIFICATION_EXCERPT_MAX = 120;


export class DmService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly dms: DmRepository,
    private readonly users: UserRepository,
    private readonly docs: DocumentRepository,
    private readonly notifications: NotificationRepository,
  ) {}

  /** People this user may start a conversation with, mirroring the open() rules. */
  async contacts(p: Principal): Promise<DmContactRow[]> {
    const cross = can(p, 'communication.dmCrossSite');
    const rows = await this.dms.listContacts(this.pool, p.id, cross);
    if (cross || can(p, 'communication.dmAnyone')) return rows;
    // Messageable by anyone: holders of a role whose bundle carries communication.dmAnyone.
    const managerRoles = new Set(await new RoleRepository().codesWithCapability(this.pool, 'communication.dmAnyone'));
    return rows.filter((r) => r.roles.some((role) => managerRoles.has(role)));
  }

  async list(p: Principal, includeArchived = false): Promise<{ items: DmConversationRow[]; unreadTotal: number }> {
    const [items, unreadTotal] = await Promise.all([
      this.dms.listForUser(this.pool, p.id, includeArchived),
      this.dms.unreadTotal(this.pool, p.id),
    ]);
    return { items, unreadTotal };
  }

  /** Pin or archive a chat for this person only (his section 14: exactly like WhatsApp). */
  async pin(p: Principal, conversationId: string, pinned: boolean): Promise<void> {
    if (!(await this.dms.isParticipant(this.pool, conversationId, p.id))) throw notFound('Conversation not found');
    await this.dms.setPinned(this.pool, conversationId, p.id, pinned);
  }

  async archive(p: Principal, conversationId: string, archived: boolean): Promise<void> {
    if (!(await this.dms.isParticipant(this.pool, conversationId, p.id))) throw notFound('Conversation not found');
    await this.dms.setArchived(this.pool, conversationId, p.id, archived);
  }

  /** Open (or reuse) the 1:1 conversation with another user, optionally anchored to a document. */
  async open(p: Principal, targetUserId: string, documentId?: string): Promise<{ id: string; reused: boolean }> {
    if (!can(p, 'communication.dm')) throw forbidden('Direct messages are not allowed for your account');
    if (targetUserId === p.id) throw invalid('Cannot message yourself');
    const target = await this.users.loadProfile(this.pool, targetUserId);
    if (!target) throw notFound('User not found');

    const existing = await this.dms.findDirect(this.pool, p.id, targetUserId);
    if (existing) return { id: existing, reused: true };

    // Capability-based initiation rules: communication.dmAnyone messages anyone in scope;
    // other users may start a conversation with someone who shares a factory (their managers
    // and admins are in scope by definition). Cross-factory DMs need communication.dmCrossSite.
    if (!can(p, 'communication.dmCrossSite')) {
      const shared = await this.dms.sharedSites(this.pool, p.id, targetUserId);
      if (shared.length === 0) throw forbidden('No shared factory with this user');
      if (!can(p, 'communication.dmAnyone')) {
        const tp = await this.users.loadPrincipal(this.pool, targetUserId);
        if (!tp || !can(tp, 'communication.dmAnyone')) throw forbidden('You can start a conversation only with a manager or admin');
      }
    }

    if (documentId) {
      const doc = await this.docs.detail(this.pool, documentId);
      if (!doc) throw notFound('Document not found');
      // A paper out of reach answers 404 here too: a direct message is the same question about the
      // same paper, and a 403 would confirm the paper exists for any id someone tries.
      if (!(await canOpenDocument(this.pool, this.docs, p, doc))) throw notFound('Document not found');
    }

    const id = await this.dms.create(this.pool, p.id, documentId ?? null, [p.id, targetUserId]);
    return { id, reused: false };
  }

  async listMessages(p: Principal, conversationId: string, limit: number): Promise<DmMessageRow[]> {
    if (!(await this.dms.isParticipant(this.pool, conversationId, p.id))) throw forbidden('Not a participant');
    return this.dms.listMessages(this.pool, conversationId, Math.min(Math.max(limit, 1), 200));
  }

  async post(p: Principal, conversationId: string, body: string, documentId?: string, attachmentId?: string): Promise<DmMessageRow> {
    if (!can(p, 'communication.dm')) throw forbidden('Direct messages are not allowed for your account');
    const text = body.trim();
    if (!text && !documentId && !attachmentId) throw invalid('Message needs text, a paper or a file');
    if (!(await this.dms.isParticipant(this.pool, conversationId, p.id))) throw forbidden('Not a participant');
    // A message may name a paper only if its sender may open that paper: the message must never hand
    // someone a paper they could not open themselves.
    if (documentId) {
      const doc = await this.docs.detail(this.pool, documentId);
      if (!doc) throw notFound('Paper not found');
      if (!(await canOpenDocument(this.pool, this.docs, p, doc))) throw forbiddenBecause('no_document_access', 'No access to this paper');
    }
    // A file may only be sent into the chat it was uploaded to.
    if (attachmentId && !(await this.dms.attachmentIn(this.pool, conversationId, attachmentId))) {
      throw invalid('That file does not belong to this conversation', { attachmentId: 'unknown' });
    }
    const row = await this.dms.insertMessage(this.pool, conversationId, p.id, text, documentId ?? null, attachmentId ?? null);
    const others = await this.dms.otherParticipants(this.pool, conversationId, p.id);
    if (others.length > 0) {
      await this.notifications.insertMany(
        this.pool,
        others.map((userId) => ({
          userId,
          documentId: null,
          event: 'dm_message',
          payload: {
            conversationId, senderName: row.sender_name,
            excerpt: (text || row.document_number || row.attachment_name || '').slice(0, NOTIFICATION_EXCERPT_MAX),
          },
        })),
      );
    }
    return row;
  }

  async markRead(p: Principal, conversationId: string): Promise<void> {
    if (!(await this.dms.isParticipant(this.pool, conversationId, p.id))) throw forbidden('Not a participant');
    await this.dms.markRead(this.pool, conversationId, p.id);
  }
}
