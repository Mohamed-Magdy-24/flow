import type pg from 'pg';
import { conflict, notFound } from '../shared/errors.js';
import { can, capabilityRefusal } from '../domain/capabilities.js';
import type { PaperFacts } from '../domain/rules/condition.js';
import { hasSiteAccess, type Principal } from '../domain/authorization.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { DocumentRepository } from '../infrastructure/repositories/document-repository.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { EtaRepository, EtaSubmissionRow } from '../infrastructure/repositories/eta-repository.js';
import type { EtaApiPort } from './eta-ports.js';
import type { EtaSettingsService } from './eta-settings-service.js';
import { EtaDocumentStatus, type EtaSubmittedStatus } from '../domain/eta/invoice/invoice-types.js';
/**
 * Puts the signature inside the document, exactly where ETA expects it. The signed content is the
 * document without this section (sdk.invoicing.eta.gov.eg/documents/invoice-v1-0/), so the original
 * bytes are kept and the signature is appended rather than the document being rebuilt.
 */
export function signedDocument(payload: string, signatureBase64: string): string {
  const trimmed = payload.trimEnd();
  if (!trimmed.endsWith('}')) throw new Error('the stored document is not a JSON object');
  const body = trimmed.slice(0, -1);
  const signatures = JSON.stringify([{ type: 'I', value: signatureBase64 }]);
  return `${body},"signatures":${signatures}}`;
}
/**
 * The submission client.
 *
 * It is built and tested against ETA's documented API shape and against a local stand-in that
 * speaks the same contract, and it has never been called on the real portal: that needs the
 * company's own client id and secret, which Flow does not have. The environment is configuration
 * only, so switching from preproduction to production is a setting, not a code change.
 *
 * Every attempt is written down with what ETA answered. A failed attempt is never retried
 * automatically: ETA treats an identical submission within ten minutes as a duplicate and starts
 * throttling, so the decision to send again belongs to a person.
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
export class EtaSubmissionService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly eta: EtaRepository,
    private readonly documents: DocumentRepository,
    private readonly audit: AuditRepository,
    private readonly settings: EtaSettingsService,
    private readonly api: EtaApiPort,
  ) {}
  async submit(p: Principal, documentId: string) {
    const paper = await this.documents.get(this.pool, documentId);
    if (!paper) throw notFound('Document not found');
    if (!hasSiteAccess(p, paper.siteId)) throw notFound('Document not found');
    if (!can(p, 'documents.etaSubmit', paper.siteId, factsOf(paper))) {
      throw capabilityRefusal(p, 'documents.etaSubmit', 'Only finance and administration can sign and submit an e-invoice', paper.siteId, factsOf(paper));
    }
    const document = await this.eta.document(this.pool, documentId);
    if (!document) throw conflict('There is no invoice document for this paper yet');
    if (!document.signature) throw conflict('This document has not been signed: Flow does not submit an unsigned invoice');
    if (document.status === EtaDocumentStatus.Accepted) throw conflict('ETA has already accepted this document');
    if (document.status !== EtaDocumentStatus.Signed && document.status !== EtaDocumentStatus.Submitted) {
      throw conflict(`This document is ${document.status} and cannot be submitted`);
    }
    const credentials = await this.settings.clientCredentials(paper.siteId);
    if (!credentials) {
      throw conflict('This factory has no ETA client id and secret stored: an administrator has to enter them before anything can be submitted');
    }
    const signed = signedDocument(document.payload, document.signature.value);
    const attempt = await this.eta.nextAttempt(this.pool, documentId);
    const requestedAt = new Date().toISOString();
    let result;
    try {
      result = await this.api.submit({
        environment: credentials.environment,
        clientId: credentials.clientId,
        clientSecret: credentials.clientSecret,
        documents: [JSON.parse(signed) as unknown],
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'the ETA client failed';
      await this.record(documentId, {
        attempt,
        environment: credentials.environment,
        httpStatus: null,
        outcome: 'failed',
        submissionUuid: null,
        etaUuid: null,
        longId: null,
        errorCode: 'transport',
        errorMessage: message,
        correlationId: null,
        requestedAt,
      });
      await withTransaction(this.pool, async (tx) => {
        await this.audit.append(tx, {
          actorId: p.id,
          entity: 'eta_submission',
          entityId: documentId,
          action: 'submit-failed',
          before: null,
          after: { attempt, environment: credentials.environment, error: message },
        });
      });
      throw conflict(`ETA could not be reached: ${message}`);
    }
    const accepted = result.accepted.find((d) => d.internalId === paper.number) ?? result.accepted[0];
    const rejected = result.rejected.find((d) => d.internalId === paper.number) ?? result.rejected[0];
    const outcome: 'accepted' | 'rejected' | 'failed' = accepted ? 'accepted' : rejected || result.httpStatus >= 400 ? 'rejected' : 'failed';
    const status: EtaSubmittedStatus = accepted ? EtaDocumentStatus.Accepted : outcome === 'rejected' ? EtaDocumentStatus.Rejected : EtaDocumentStatus.Submitted;
    await this.record(documentId, {
      attempt,
      environment: credentials.environment,
      httpStatus: result.httpStatus,
      outcome,
      submissionUuid: result.submissionUuid,
      etaUuid: accepted?.uuid ?? null,
      longId: accepted?.longId ?? null,
      errorCode: rejected?.code ?? result.errorCode,
      errorMessage: rejected?.message ?? result.errorMessage,
      correlationId: result.correlationId,
      requestedAt,
    });
    // A failure that never became a submission leaves the document exactly as it was: signed, and
    // sendable again. The attempt is written down, and the caller is told, instead of being handed a
    // 200 for a submission the authority never took.
    if (outcome === 'failed') {
      const reason = rejected?.message ?? result.errorMessage ?? 'the answer could not be read';
      await withTransaction(this.pool, async (tx) => {
        await this.audit.append(tx, {
          actorId: p.id,
          entity: 'eta_submission',
          entityId: documentId,
          action: 'submit-failed',
          before: { status: document.status },
          after: { attempt, environment: credentials.environment, httpStatus: result.httpStatus, errorCode: rejected?.code ?? result.errorCode, error: reason },
        });
      });
      throw conflict(`ETA did not take the submission: ${reason}`);
    }
    await withTransaction(this.pool, async (tx) => {
      await this.eta.markSubmitted(tx, documentId, {
        status,
        etaUuid: accepted?.uuid ?? null,
        longId: accepted?.longId ?? null,
        submissionUuid: result.submissionUuid,
      });
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'eta_submission',
        entityId: documentId,
        action: 'submit',
        before: { status: document.status },
        after: {
          attempt,
          environment: credentials.environment,
          httpStatus: result.httpStatus,
          submissionUuid: result.submissionUuid,
          etaUuid: accepted?.uuid ?? null,
          errorCode: rejected?.code ?? result.errorCode,
        },
      });
    });

    return {
      attempt,
      environment: credentials.environment,
      httpStatus: result.httpStatus,
      outcome,
      submissionUuid: result.submissionUuid,
      etaUuid: accepted?.uuid ?? null,
      longId: accepted?.longId ?? null,
      correlationId: result.correlationId,
      errorCode: rejected?.code ?? result.errorCode,
      errorMessage: rejected?.message ?? result.errorMessage,
    };
  }

  private async record(documentId: string, row: EtaSubmissionRow): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      await this.eta.recordSubmission(tx, { ...row, documentId });
    });
  }

  async attempts(p: Principal, documentId: string) {
    const paper = await this.documents.get(this.pool, documentId);
    if (!paper) throw notFound('Document not found');
    if (!hasSiteAccess(p, paper.siteId)) throw notFound('Document not found');
    if (!can(p, 'documents.etaInvoice', paper.siteId, factsOf(paper))) {
      throw capabilityRefusal(p, 'documents.etaInvoice', 'Not allowed to read e-invoice attempts', paper.siteId, factsOf(paper));
    }
    return this.eta.submissions(this.pool, documentId);
  }
}
