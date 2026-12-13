import type pg from 'pg';
import { invalid, notFound } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { Principal } from '../domain/authorization.js';
import { decodeSignature, type SignaturePayload } from '../domain/signature.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { UserSignatureRepository } from '../infrastructure/repositories/user-signature-repository.js';

/**
 * A manager's own signature. They draw or upload it once on their account and every approval they
 * give carries it. Only the account holder can set, replace or remove it; another account sees it
 * only as the mark it already left on a paper.
 */
export class SignatureService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly signatures: UserSignatureRepository,
    private readonly audit: AuditRepository,
    private readonly limits: { signatureMaxBytes: number },
  ) {}

  async set(p: Principal, payload: SignaturePayload): Promise<void> {
    const image = decodeSignature(payload, this.limits.signatureMaxBytes);
    if (!image) throw invalid('A signature image is required', { signature: 'required' });
    await withTransaction(this.pool, async (tx) => {
      const before = await this.signatures.has(tx, p.id);
      await this.signatures.set(tx, p.id, image.mime, image.bytes);
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'user',
        entityId: p.id,
        action: before ? 'replace_signature' : 'set_signature',
        before: before ? { present: true } : null,
        after: { mime: image.mime, bytes: image.bytes.length },
      });
    });
  }

  async mine(p: Principal): Promise<{ mime: string; bytes: Buffer }> {
    const mine = await this.signatures.get(this.pool, p.id);
    if (!mine) throw notFound('No signature on this account');
    return { mime: mine.mime, bytes: mine.bytes };
  }

  async remove(p: Principal): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      const removed = await this.signatures.remove(tx, p.id);
      if (!removed) throw notFound('No signature on this account');
      await this.audit.append(tx, { actorId: p.id, entity: 'user', entityId: p.id, action: 'remove_signature', before: { present: true }, after: null });
    });
  }
}
