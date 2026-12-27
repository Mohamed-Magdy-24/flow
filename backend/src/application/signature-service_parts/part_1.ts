import { invalid } from '../../shared/errors.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import type { Principal } from '../../domain/authorization.js';
import { type SignaturePayload } from '../../domain/signature.js';
import type { UserSignatureMeta } from '../../infrastructure/repositories/user-signature-repository.js';
import { SignatureService } from './part_0.js';

const __proto_SignatureService_set: SignatureService['set'] = async function(this: SignatureService, p: Principal, payload: SignaturePayload) {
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
  };
try { SignatureService.prototype.set = __proto_SignatureService_set; } catch { queueMicrotask(() => { SignatureService.prototype.set = __proto_SignatureService_set; }); }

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

export const view = (meta: UserSignatureMeta): SignatureView => ({
  id: meta.id,
  label: meta.label,
  mime: meta.mime,
  sizeBytes: meta.sizeBytes,
  isActive: meta.isActive,
  createdAt: meta.createdAt.toISOString(),
  updatedAt: meta.updatedAt.toISOString(),
});

export function cleanSignatureLabel(raw: string | null | undefined): string | undefined {
  if (raw === undefined || raw === null) return undefined;
  const label = raw.trim();
  if (label.length < 1 || label.length > 60 || /[\u0000-\u001f\u007f]/.test(label)) {
    throw invalid('A signature label is 1 to 60 printable characters', { label: 'length' });
  }
  return label;
}
