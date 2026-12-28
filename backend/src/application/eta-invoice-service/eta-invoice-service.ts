import { DocumentStatus } from '../../domain/document-state.js';
import { __EtaInvoiceService_generate as __delegate_EtaInvoiceService_generate } from './generation.js';
import { __EtaInvoiceService_saveData as __delegate_EtaInvoiceService_saveData } from './invoice-data-inputs.js';
import type pg from 'pg';
import { conflict, forbidden, notFound } from '../../shared/errors.js';
import { can, capabilityRefusal } from '../../domain/capabilities.js';
import { hasSiteAccess, type Principal } from '../../domain/authorization.js';

import { qrPayload } from '../../domain/eta/qr.js';
import { DEFAULT_INSTALLATION_CURRENCY } from '../../domain/currency.js';
import type { DocumentRepository } from '../../infrastructure/repositories/document-repository.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';
import type { EtaRepository } from '../../infrastructure/repositories/eta-repository.js';
import { factsOf, toPaper } from './invoice-data-inputs.js';
import type { EtaPaper, InvoiceDataInput } from './invoice-data-inputs.js';

export class EtaInvoiceService {
constructor(
     readonly pool: pg.Pool,
     readonly eta: EtaRepository,
     readonly documents: DocumentRepository,
     readonly audit: AuditRepository,
    /** Written on every invoice line; see INSTALLATION_CURRENCY for why ETA keeps the default. */
     readonly installationCurrency: string = DEFAULT_INSTALLATION_CURRENCY,
  ) {}
 async load(p: Principal, documentId: string): Promise<EtaPaper> {
    const row = await this.documents.get(this.pool, documentId);
    if (!row) throw notFound('Document not found');
    if (!hasSiteAccess(p, row.siteId)) throw notFound('Document not found');
    if (!can(p, 'documents.etaInvoice', row.siteId, factsOf(row))) {
      throw capabilityRefusal(p, 'documents.etaInvoice', 'Not allowed to work on e-invoices', row.siteId, factsOf(row));
    }
    return toPaper(row);
  }
 assertEditable(p: Principal, paper: EtaPaper): void {
    if (paper.status !== DocumentStatus.Draft && paper.status !== DocumentStatus.Returned) {
      throw conflict('The invoice data can only change while the paper is a draft or has been returned');
    }
    if (paper.creatorId !== p.id && !can(p, 'documents.etaSubmit')) {
      throw forbidden('Only the account that wrote the paper, or finance, can enter its invoice data');
    }
  }
async read(p: Principal, documentId: string) {
    const paper = await this.load(p, documentId);
    const [party, lines, document, profile] = await Promise.all([
      this.eta.party(this.pool, documentId),
      this.eta.lines(this.pool, documentId),
      this.eta.document(this.pool, documentId),
      this.eta.profile(this.pool, paper.siteId),
    ]);
    return {
      paper,
      profileConfigured: profile !== null,
      receiver: party,
      lines,
      document: document
        ? {
            internalUuid: document.internalUuid,
            status: document.status,
            environment: document.environment,
            canonicalHash: document.canonicalHash,
            signed: document.signature !== null,
            etaUuid: document.etaUuid,
            etaLongId: document.etaLongId,
            submissionUuid: document.etaSubmissionUuid,
            generatedAt: document.generatedAt,
            signedAt: document.signedAt,
            submittedAt: document.submittedAt,
            payload: JSON.parse(document.payload) as unknown,
            qr: qrPayload({ etaUuid: document.etaUuid, longId: document.etaLongId, template: profile?.verificationUrlTemplate ?? null }),
          }
        : null,
    };
  }

  generate(p: Principal, documentId: string, now?: Date): Promise<{ internalUuid: string; status: "generated"; environment: "preproduction" | "production"; canonicalHash: string; total: string; taxTotals: { taxType: string; amount: string; }[]; violations: never[]; qr: import("../../domain/eta/qr.js").QrPayload; }> { return __delegate_EtaInvoiceService_generate.call(this, p, documentId, now); }
  saveData(p: Principal, documentId: string, input: InvoiceDataInput): Promise<void> { return __delegate_EtaInvoiceService_saveData.call(this, p, documentId, input); }
}

