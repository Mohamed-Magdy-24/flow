import type pg from 'pg';
import { conflict, notFound } from '../shared/errors.js';
import { can, capabilityRefusal } from '../domain/capabilities.js';
import type { PaperFacts } from '../domain/rules/condition.js';
import { hasSiteAccess, type Principal } from '../domain/authorization.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { DocumentRepository } from '../infrastructure/repositories/document-repository.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { EtaRepository } from '../infrastructure/repositories/eta-repository.js';
import { SigningBridgeError, type SigningBridgePort } from './eta-ports.js';
import { EtaDocumentStatus } from '../domain/eta/invoice/invoice-types.js';

/**
 * The signing boundary.
 *
 * Flow never holds the company's private key and never signs. The document leaves Flow as JSON,
 * goes to a bridge the operator runs on the machine the company's USB token is plugged into, and
 * comes back with a CAdES-BES signature that Flow stores and never inspects. There is no
 * server-side certificate, no software key and no placeholder signature anywhere in this build: if
 * no bridge is configured, signing is refused, and a document that has not been signed cannot be
 * submitted.
 */

/** The paper, in the shape a rule's condition reads. */
const factsOf = (row: { id: string; siteId: string; departmentId: string | null; docTypeId: string; status: string; creatorId: string; amount?: string | null; currentStep?: number | null }): PaperFacts => ({
  id: row.id,
  siteId: row.siteId,
  departmentId: row.departmentId,
  documentTypeId: row.docTypeId,
  status: row.status,
  creatorId: row.creatorId,
  amount: row.amount === null || row.amount === undefined ? null : Number(row.amount),
  stepNo: row.currentStep ?? null,
});

export class EtaSigningService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly eta: EtaRepository,
    private readonly documents: DocumentRepository,
    private readonly audit: AuditRepository,
    private readonly bridge: SigningBridgePort,
  ) {}

  private async loadForSigning(p: Principal, documentId: string) {
    const paper = await this.documents.get(this.pool, documentId);
    if (!paper) throw notFound('Document not found');
    if (!hasSiteAccess(p, paper.siteId)) throw notFound('Document not found');
    if (!can(p, 'documents.etaSubmit', paper.siteId, factsOf(paper))) {
      throw capabilityRefusal(p, 'documents.etaSubmit', 'Only finance and administration can sign and submit an e-invoice', paper.siteId, factsOf(paper));
    }
    return paper;
  }

  /** True when this installation can sign at all: shown to the UI so a missing bridge is visible before anyone tries. */
  get bridgeConfigured(): boolean {
    return this.bridge.configured;
  }

  /**
   * Sends the unsigned document to the bridge and stores exactly what came back. The stored
   * canonical hash is the one the bridge was asked to sign, so the operator can check later which
   * bytes a signature belongs to.
   */
  async sign(p: Principal, documentId: string) {
    await this.loadForSigning(p, documentId);
    if (!this.bridge.configured) {
      throw conflict('No signing bridge is configured on this installation: run the bridge on the machine that holds the company\u2019s token and set its address first');
    }
    const document = await this.eta.document(this.pool, documentId);
    if (!document) throw conflict('There is no invoice document to sign yet: generate it first');
    if (document.status !== EtaDocumentStatus.Generated) throw conflict('This invoice document has already been signed');
    if (!document.canonicalHash) throw conflict('The stored document has no hash to sign');

    let result;
    try {
      result = await this.bridge.sign({
        internalUuid: document.internalUuid,
        canonicalHash: document.canonicalHash,
        document: document.payload,
        environment: document.environment,
      });
    } catch (error) {
      if (error instanceof SigningBridgeError) throw conflict(`The signing bridge could not sign: ${error.message}`);
      throw error;
    }

    const signature = {
      type: 'I' as const,
      value: result.signature,
      ...(result.certificateThumbprint ? { certificateThumbprint: result.certificateThumbprint } : {}),
      signedAt: new Date().toISOString(),
    };

    await withTransaction(this.pool, async (tx) => {
      await this.eta.markSigned(tx, documentId, signature);
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'eta_document',
        entityId: documentId,
        action: 'sign',
        before: { status: document.status },
        // The signature itself is not written to the audit trail: only that it happened and which certificate.
        after: { status: EtaDocumentStatus.Signed, certificateThumbprint: result.certificateThumbprint ?? null },
      });
    });

    return { status: EtaDocumentStatus.Signed, certificateThumbprint: result.certificateThumbprint ?? null, signedAt: signature.signedAt };
  }
}
