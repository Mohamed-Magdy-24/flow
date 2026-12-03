import { can } from '../domain/capabilities.js';
import type pg from 'pg';
import { forbidden, invalid, notFound } from '../shared/errors.js';
import { hasAnyRole, type Principal } from '../domain/authorization.js';
import { ROLE } from '../domain/roles.js';
import type { DmRepository, DmContactRow, DmConversationRow, DmMessageRow } from '../infrastructure/repositories/dm-repository.js';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';
import type { DocumentRepository } from '../infrastructure/repositories/document-repository.js';
import { canOpenDocument } from './document-visibility.js';

/** Admins and managers may open a direct conversation with anyone in their scope. */
const MANAGER_ROLES = [
  ROLE.SYSTEM_ADMIN,
  ROLE.CFO,
  ROLE.GM,
  ROLE.ACCOUNTS_ADMIN,
  ROLE.FINANCE_MANAGER,
  ROLE.DEPT_MANAGER,
  ROLE.FACTORY_MANAGER,
  ROLE.PURCHASING_MANAGER,
] as const;

const CROSS_SITE_ROLES = [ROLE.SYSTEM_ADMIN, ROLE.CFO, ROLE.GM] as const;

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
    const cross = hasAnyRole(p, [...CROSS_SITE_ROLES]);
    const rows = await this.dms.listContacts(this.pool, p.id, cross);
    if (cross || hasAnyRole(p, [...MANAGER_ROLES])) return rows;
    return rows.filter((r) => r.roles.some((role) => (MANAGER_ROLES as readonly string[]).includes(role)));
  }

  async list(p: Principal): Promise<{ items: DmConversationRow[]; unreadTotal: number }> {
    const [items, unreadTotal] = await Promise.all([this.dms.listForUser(this.pool, p.id), this.dms.unreadTotal(this.pool, p.id)]);
    return { items, unreadTotal };
  }

  /** Open (or reuse) the 1:1 conversation with another user, optionally anchored to a document. */
  async open(p: Principal, targetUserId: string, documentId?: string): Promise<{ id: string; reused: boolean }> {
    if (!can(p, 'communication.dm')) throw forbidden('Direct messages are not allowed for your account');
    if (targetUserId === p.id) throw invalid('Cannot message yourself');
    const target = await this.users.loadProfile(this.pool, targetUserId);
    if (!target) throw notFound('User not found');

    const existing = await this.dms.findDirect(this.pool, p.id, targetUserId);
    if (existing) return { id: existing, reused: true };

    // Role-based initiation rules: managers/admins message anyone in scope; other
    // users may start a conversation with someone who shares a site (their managers
    // and admins are in scope by definition). Cross-site DMs need an all-site role.
    if (!hasAnyRole(p, [...CROSS_SITE_ROLES])) {
      const shared = await this.dms.sharedSites(this.pool, p.id, targetUserId);
      if (shared.length === 0) throw forbidden('No shared factory with this user');
      if (!hasAnyRole(p, [...MANAGER_ROLES])) {
        const targetIsManager = target.roles.some((r) => (MANAGER_ROLES as readonly string[]).includes(r));
        if (!targetIsManager) throw forbidden('You can start a conversation only with a manager or admin');
      }
    }

    if (documentId) {
      const doc = await this.docs.detail(this.pool, documentId);
      if (!doc) throw notFound('Document not found');
      if (!(await canOpenDocument(this.pool, this.docs, p, doc))) throw forbidden('No access to this document');
    }

    const id = await this.dms.create(this.pool, p.id, documentId ?? null, [p.id, targetUserId]);
    return { id, reused: false };
  }

  async listMessages(p: Principal, conversationId: string, limit: number): Promise<DmMessageRow[]> {
    if (!(await this.dms.isParticipant(this.pool, conversationId, p.id))) throw forbidden('Not a participant');
    return this.dms.listMessages(this.pool, conversationId, Math.min(Math.max(limit, 1), 200));
  }

  async post(p: Principal, conversationId: string, body: string): Promise<DmMessageRow> {
    if (!can(p, 'communication.dm')) throw forbidden('Direct messages are not allowed for your account');
    const text = body.trim();
    if (!text) throw invalid('Message needs text');
    if (!(await this.dms.isParticipant(this.pool, conversationId, p.id))) throw forbidden('Not a participant');
    const row = await this.dms.insertMessage(this.pool, conversationId, p.id, text);
    const others = await this.dms.otherParticipants(this.pool, conversationId, p.id);
    if (others.length > 0) {
      await this.notifications.insertMany(
        this.pool,
        others.map((userId) => ({
          userId,
          documentId: null,
          event: 'dm_message',
          payload: { conversationId, senderName: row.sender_name, excerpt: text.slice(0, 120) },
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
