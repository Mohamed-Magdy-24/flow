import type pg from 'pg';
import { conflict, invalid, notFound } from '../../shared/errors.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import type { Principal } from '../../domain/authorization.js';
import { decodeSignature, type SignaturePayload } from '../../domain/signature.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';
import type { UserSignatureRepository } from '../../infrastructure/repositories/user-signature-repository.js';
import { view, cleanSignatureLabel, MAX_SIGNATURES_PER_USER } from './part_1.js';
import type { SignatureView } from './part_1.js';

// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging
export class SignatureService {
constructor(
     readonly pool: pg.Pool,
     readonly signatures: UserSignatureRepository,
     readonly audit: AuditRepository,
     readonly limits: { signatureMaxBytes: number },
  ) {}
 decodeStored(payload: SignaturePayload) {
    const image = decodeSignature(payload, this.limits.signatureMaxBytes, { pngOnly: true });
    if (!image) throw invalid('A signature image is required', { signature: 'required' });
    return image;
  }
async list(p: Principal): Promise<SignatureView[]> {
    return (await this.signatures.list(this.pool, p.id)).map(view);
  }
async image(p: Principal, id: string): Promise<{ mime: string; bytes: Buffer }> {
    const own = await this.signatures.getOwn(this.pool, p.id, id);
    if (!own) throw notFound('No such signature on this account');
    return { mime: own.mime, bytes: own.bytes };
  }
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
async mine(p: Principal): Promise<{ mime: string; bytes: Buffer }> {
    const active = await this.signatures.getActive(this.pool, p.id);
    if (!active) throw notFound('No signature on this account');
    return { mime: active.mime, bytes: active.bytes };
  }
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
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging
export interface SignatureService {
  create(p: Principal, input: { label?: string | null | undefined; activate?: boolean | undefined } & SignaturePayload): Promise<SignatureView>;
  set(p: Principal, payload: SignaturePayload): Promise<void>;
}

const __proto_SignatureService_create: SignatureService['create'] = async function(this: SignatureService, p: Principal, input: { label?: string | null | undefined; activate?: boolean | undefined } & SignaturePayload) {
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
  };
try { SignatureService.prototype.create = __proto_SignatureService_create; } catch { queueMicrotask(() => { SignatureService.prototype.create = __proto_SignatureService_create; }); }
