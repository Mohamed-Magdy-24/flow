import type pg from 'pg';
import type { DmRepository } from '../infrastructure/repositories/dm-repository.js';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';

/** Characters of a chat message shown in the notification preview. */
export const DM_EXCERPT_MAX = 120;

/**
 * Everyone else in the chat hears about a new message (his section 15: a notification for everything).
 * Words, a paper, a file and a sticker all come through here, so the four cannot drift apart.
 */
export async function notifyDmMessage(
  deps: { pool: pg.Pool; dms: DmRepository; notifications: NotificationRepository },
  message: { conversationId: string; senderId: string; senderName: string; excerpt: string },
): Promise<void> {
  const others = await deps.dms.otherParticipants(deps.pool, message.conversationId, message.senderId);
  if (others.length === 0) return;
  await deps.notifications.insertMany(deps.pool, others.map((userId) => ({
    userId,
    documentId: null,
    event: 'dm_message',
    payload: {
      conversationId: message.conversationId,
      senderName: message.senderName,
      excerpt: message.excerpt.slice(0, DM_EXCERPT_MAX),
    },
  })));
}
