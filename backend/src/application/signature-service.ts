import type pg from 'pg';
import { conflict, invalid, notFound } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { Principal } from '../domain/authorization.js';
import { decodeSignature, type SignaturePayload } from '../domain/signature.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type {
  UserSignatureMeta,
  UserSignatureRepository,
} from '../infrastructure/repositories/user-signature-repository.js';

/** How many signatures one account may keep; each is a stored picture, so the shelf is finite. */
export const MAX_SIGNATURES_PER_USER = 10;

export interface SignatureView {
  id: string;
  label: string;
  mime: string;
  sizeBytes: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

const view = (meta: UserSignatureMeta): SignatureView => ({
  id: meta.id,
  label: meta.label,
  mime: meta.mime,
  sizeBytes: meta.sizeBytes,
  isActive: meta.isActive,
  createdAt: meta.createdAt.toISOString(),
  updatedAt: meta.updatedAt.toISOString(),
});

/** A label names one of the account's signatures on screen: short, printable, trimmed. */
export function cleanSignatureLabel(raw: string | null | undefined): string | undefined {
  if (raw === undefined || raw === null) return undefined;
  const label = raw.trim();
  if (label.length < 1 || label.length > 60 || /[\u0000-\u001f\u007f]/.test(label)) {
    throw invalid('A signature label is 1 to 60 printable characters', { label: 'length' });
  }
  return label;
}

/**
 * A manager's own signatures. They keep several, each labelled, and exactly
 * one is active: the one every approval they give carries, stamped with
 * their name and Flow ID. Extraction from a drawing or photograph happens
 * on the client, so what is stored here is only the extracted PNG. Only
 * the account holder can list, create, rename, replace, activate or remove
 * their signatures; another account sees a signature only as the mark it
 * already left on a paper. Every change is audited in the same transaction.
 */
export class SignatureService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly signatures: UserSignatureRepository,
    private readonly audit: AuditRepository,
    private readonly limits: { signatureMaxBytes: number },
  ) {}

  private decodeStored(payload: SignaturePayload) {
    const image = decodeSignature(payload, this.limits.signatureMaxBytes, { pngOnly: true });
    if (!image) throw invalid('A signature image is required', { signature: 'required' });
    return image;
  }

  /** The account's signatures, active first, without the pictures themselves. */
  async list(p: Principal): Promise<SignatureView[]> {
    return (await this.signatures.list(this.pool, p.id)).map(view);
  }

  /** One of the account's signature pictures, for its own preview. Nobody else's, ever. */
  async image(p: Principal, id: string): Promise<{ mime: string; bytes: Buffer }> {
    const own = await this.signatures.getOwn(this.pool, p.id, id);
    if (!own) throw notFound('No such signature on this account');
    return { mime: own.mime, bytes: own.bytes };
  }

  /**
   * Adds a signature. The first one an account holds is active whether or
   * not it asks to be; a later one is active only when `activate` says so,
   * which deactivates the one that was. An unnamed signature is labelled
   * "Signature", "Signature 2", and so on past the names already taken.
   */
  async create(
    p: Principal,
    input: { label?: string | null | undefined; activate?: boolean | undefined } & SignaturePayload,
  ): Promise<SignatureView> {
    const image = this.decodeStored(input);
    const asked = cleanSignatureLabel(input.label);
    return withTransaction(this.pool, async (tx) => {
      await this.signatures.lockUser(tx, p.id);
      const existing = await this.signatures.list(tx, p.id);
      if (existing.length >= MAX_SIGNATURES_PER_USER) {
        throw invalid(`An account may keep at most ${MAX_SIGNATURES_PER_USER} signatures`, { signatures: 'limit' });
      }
      const taken = new Set(existing.map((s) => s.label.toLowerCase()));
      let label = asked;
      if (label === undefined) {
        label = 'Signature';
        for (let n = 2; taken.has(label.toLowerCase()); n++) label = `Signature ${n}`;
      } else if (taken.has(label.toLowerCase())) {
        throw conflict('A signature with that label already exists on this account', { label: 'duplicate' });
      }
      const isActive = existing.length === 0 || input.activate === true;
      const made = await this.signatures.create(tx, {
        userId: p.id,
        label,
        mime: image.mime,
        bytes: image.bytes,
        isActive,
      });
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'user',
        entityId: p.id,
        action: 'create_signature',
        before: null,
        after: { signatureId: made.id, label: made.label, mime: made.mime, bytes: made.sizeBytes, isActive: made.isActive },
      });
      return view(made);
    });
  }

  /** Renames one signature, replaces its picture with a newly extracted PNG, or both. */
  async update(
    p: Principal,
    id: string,
    input: { label?: string | null | undefined; signature?: SignaturePayload | undefined },
  ): Promise<SignatureView> {
    const label = cleanSignatureLabel(input.label);
    const image = input.signature ? this.decodeStored(input.signature) : undefined;
    if (label === undefined && !image) {
      throw invalid('Nothing to change: give a label, a signature image, or both', { signature: 'empty_patch' });
    }
    return withTransaction(this.pool, async (tx) => {
      await this.signatures.lockUser(tx, p.id);
      const before = await this.signatures.getOwn(tx, p.id, id);
      if (!before) throw notFound('No such signature on this account');
      if (label !== undefined && label.toLowerCase() !== before.label.toLowerCase()) {
        const clash = (await this.signatures.list(tx, p.id)).some(
          (s) => s.id !== id && s.label.toLowerCase() === label.toLowerCase(),
        );
        if (clash) throw conflict('A signature with that label already exists on this account', { label: 'duplicate' });
      }
      const after = await this.signatures.update(tx, p.id, id, {
        ...(label !== undefined ? { label } : {}),
        ...(image ? { mime: image.mime, bytes: image.bytes } : {}),
      });
      if (!after) throw notFound('No such signature on this account');
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'user',
        entityId: p.id,
        action: 'update_signature',
        before: { signatureId: id, label: before.label, mime: before.mime, bytes: before.bytes.length, isActive: before.isActive },
        after: { signatureId: id, label: after.label, mime: after.mime, bytes: after.sizeBytes, isActive: after.isActive },
      });
      return view(after);
    });
  }

  /** Makes one signature the active one; the one that was active stops being it. */
  async activate(p: Principal, id: string): Promise<SignatureView> {
    return withTransaction(this.pool, async (tx) => {
      await this.signatures.lockUser(tx, p.id);
      const before = await this.signatures.getActive(tx, p.id);
      const after = await this.signatures.activate(tx, p.id, id);
      if (!after) throw notFound('No such signature on this account');
      if (before?.id !== id) {
        await this.audit.append(tx, {
          actorId: p.id,
          entity: 'user',
          entityId: p.id,
          action: 'activate_signature',
          before: before ? { signatureId: before.id, label: before.label } : null,
          after: { signatureId: after.id, label: after.label },
        });
      }
      return view(after);
    });
  }

  /**
   * Removes one signature. Removing the active one promotes the most
   * recently touched of the rest, so the account is never left holding
   * signatures with none active for its next approval.
   */
  async removeOne(p: Principal, id: string): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      await this.signatures.lockUser(tx, p.id);
      const removed = await this.signatures.remove(tx, p.id, id);
      if (!removed) throw notFound('No such signature on this account');
      const promoted = removed.isActive ? await this.signatures.promoteNext(tx, p.id) : null;
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'user',
        entityId: p.id,
        action: 'remove_signature',
        before: { signatureId: removed.id, label: removed.label, isActive: removed.isActive },
        after: promoted ? { promotedSignatureId: promoted.id, promotedLabel: promoted.label } : null,
      });
    });
  }

  // --- The single-signature routes existing clients use: the active one. ---

  /** The active signature's picture. */
  async mine(p: Principal): Promise<{ mime: string; bytes: Buffer }> {
    const active = await this.signatures.getActive(this.pool, p.id);
    if (!active) throw notFound('No signature on this account');
    return { mime: active.mime, bytes: active.bytes };
  }

  /**
   * Sets the active signature's picture, replacing it in place under its
   * label, or creates the account's first (active) signature when it holds
   * none. Only the extracted PNG is stored, as with every stored signature.
   */
  async set(p: Principal, payload: SignaturePayload): Promise<void> {
    const image = this.decodeStored(payload);
    await withTransaction(this.pool, async (tx) => {
      await this.signatures.lockUser(tx, p.id);
      const active = await this.signatures.getActive(tx, p.id);
      if (active) {
        await this.signatures.update(tx, p.id, active.id, { mime: image.mime, bytes: image.bytes });
        await this.audit.append(tx, {
          actorId: p.id,
          entity: 'user',
          entityId: p.id,
          action: 'replace_signature',
          before: { signatureId: active.id, label: active.label, present: true },
          after: { signatureId: active.id, label: active.label, mime: image.mime, bytes: image.bytes.length },
        });
        return;
      }
      const existing = await this.signatures.list(tx, p.id);
      const taken = new Set(existing.map((s) => s.label.toLowerCase()));
      let label = 'Signature';
      for (let n = 2; taken.has(label.toLowerCase()); n++) label = `Signature ${n}`;
      const made = await this.signatures.create(tx, {
        userId: p.id,
        label,
        mime: image.mime,
        bytes: image.bytes,
        isActive: true,
      });
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'user',
        entityId: p.id,
        action: 'set_signature',
        before: null,
        after: { signatureId: made.id, label: made.label, mime: image.mime, bytes: image.bytes.length },
      });
    });
  }

  /** Removes the active signature, promoting another when the account holds more. */
  async remove(p: Principal): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      await this.signatures.lockUser(tx, p.id);
      const active = await this.signatures.getActive(tx, p.id);
      if (!active) throw notFound('No signature on this account');
      const removed = await this.signatures.remove(tx, p.id, active.id);
      const promoted = removed ? await this.signatures.promoteNext(tx, p.id) : null;
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'user',
        entityId: p.id,
        action: 'remove_signature',
        before: { signatureId: active.id, label: active.label, present: true },
        after: promoted ? { promotedSignatureId: promoted.id, promotedLabel: promoted.label } : null,
      });
    });
  }
}
