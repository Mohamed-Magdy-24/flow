import type pg from 'pg';
import type { Readable } from 'node:stream';
import { can } from '../domain/capabilities.js';
import { forbidden, invalid, notFound } from '../shared/errors.js';
import { uploadRefused, type UploadPolicy } from '../domain/upload-policy.js';
import { peekHead } from '../shared/peek-stream.js';
import type { Principal } from '../domain/authorization.js';
import type { DmRepository, DmMessageRow } from '../infrastructure/repositories/dm-repository.js';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';
import type { AttachmentStore } from '../infrastructure/storage/local-attachment-store.js';
import type { DmStickerRepository, DmStickerRow } from '../infrastructure/repositories/dm-sticker-repository.js';
import { notifyDmMessage } from './dm-notify.js';

/** A sticker is a small picture; anything bigger is a photo and goes into the chat as a file. */
export const STICKER_MAX_BYTES = 2 * 1024 * 1024;
const STICKER_TYPES = new Set(['image/png', 'image/webp', 'image/jpeg', 'image/gif']);
/** Enough leading bytes to recognise a program, which is never a sticker. */
const SNIFF_BYTES = 4;

/**
 * Stickers (his section 14: "send ... stickers, create stickers"). A person makes one from a picture,
 * keeps it in their own set, and sends it into any chat; the other person in the chat can see it.
 */
export class DmStickerService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly stickers: DmStickerRepository,
    private readonly store: AttachmentStore,
    private readonly uploads: UploadPolicy,
    private readonly dms: DmRepository,
    private readonly notifications: NotificationRepository,
  ) {}

  /** Create a sticker: a picture this person keeps and can send again. */
  async create(p: Principal, file: { fileName: string; mimeType: string; data: Readable }): Promise<DmStickerRow> {
    if (!can(p, 'communication.dm')) throw forbidden('Direct messages are not allowed for your account');
    if (!STICKER_TYPES.has(file.mimeType.toLowerCase())) throw invalid('A sticker must be a picture');
    if (uploadRefused(this.uploads, { fileName: file.fileName, mimeType: file.mimeType })) throw invalid('This file type is not allowed');
    const { head, stream } = await peekHead(file.data, SNIFF_BYTES);
    if (uploadRefused(this.uploads, { fileName: file.fileName, mimeType: file.mimeType, head })) throw invalid('This file type is not allowed');
    const staged = await this.store.stage(stream, STICKER_MAX_BYTES, 'A sticker must be smaller than 2 MB');
    const stored = await this.store.commit(staged, `sticker-${p.id}`, file.fileName);
    return this.stickers.insert(this.pool, {
      ownerId: p.id, fileName: file.fileName, mimeType: file.mimeType,
      byteSize: stored.byteSize, storageKey: stored.storageKey, sha256: stored.sha256,
    });
  }

  async list(p: Principal): Promise<DmStickerRow[]> {
    if (!can(p, 'communication.dm')) throw forbidden('Direct messages are not allowed for your account');
    return this.stickers.listOwn(this.pool, p.id);
  }

  async remove(p: Principal, stickerId: string): Promise<void> {
    if (!(await this.stickers.removeOwn(this.pool, stickerId, p.id))) throw notFound('Sticker not found');
  }

  /** The picture itself, for its owner or for someone in a chat where it was sent. */
  async open(p: Principal, stickerId: string): Promise<{ fileName: string; byteSize: number; sha256: string; stream: Readable }> {
    const row = await this.stickers.find(this.pool, stickerId);
    if (!row || !(await this.stickers.visibleTo(this.pool, stickerId, p.id))) throw notFound('Sticker not found');
    return { fileName: row.file_name, byteSize: Number(row.byte_size), sha256: row.sha256, stream: this.store.openStream(row.storage_key) };
  }

  /** Send one of this person's own stickers into a chat. */
  async send(p: Principal, conversationId: string, stickerId: string): Promise<DmMessageRow> {
    if (!can(p, 'communication.dm')) throw forbidden('Direct messages are not allowed for your account');
    if (!(await this.dms.isParticipant(this.pool, conversationId, p.id))) throw forbidden('Not a participant');
    if (!(await this.stickers.owned(this.pool, stickerId, p.id))) {
      throw invalid('That sticker is not in your set', { stickerId: 'unknown' });
    }
    const row = await this.dms.insertMessage(this.pool, conversationId, p.id, '', null, null, stickerId);
    await notifyDmMessage(
      { pool: this.pool, dms: this.dms, notifications: this.notifications },
      { conversationId, senderId: p.id, senderName: row.sender_name, excerpt: row.sticker_label ?? '' },
    );
    return row;
  }
}
