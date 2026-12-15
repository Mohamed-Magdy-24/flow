import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { z } from 'zod';
import { conflict, forbidden, invalid, notFound } from '../shared/errors.js';
import { can, capabilityRefusal } from '../domain/capabilities.js';
import type { PaperFacts } from '../domain/rules/condition.js';
import { hasSiteAccess, type Principal } from '../domain/authorization.js';
import { canonicalHash } from '../domain/eta/canonical.js';
import { checkInvoice } from '../domain/eta/checks.js';
import { formatDecimal, parseDecimal } from '../domain/eta/decimal.js';
import { buildEtaInvoice, type InvoiceLineInput, type ReceiverInput } from '../domain/eta/invoice.js';
import { qrPayload } from '../domain/eta/qr.js';
import { DEFAULT_INSTALLATION_CURRENCY } from '../domain/currency.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { DocumentRepository, DocumentRow } from '../infrastructure/repositories/document-repository.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { EtaLineRow, EtaPartyRow, EtaRepository } from '../infrastructure/repositories/eta-repository.js';

const receiverAddress = z
  .object({
    country: z.string().trim().length(2).default('EG'),
    governate: z.string().trim().min(1).max(100),
    regionCity: z.string().trim().min(1).max(100),
    street: z.string().trim().min(1).max(200),
    buildingNumber: z.string().trim().min(1).max(50),
    postalCode: z.string().trim().max(20).nullable().optional(),
    floor: z.string().trim().max(20).nullable().optional(),
    room: z.string().trim().max(20).nullable().optional(),
    landmark: z.string().trim().max(200).nullable().optional(),
    additionalInformation: z.string().trim().max(200).nullable().optional(),
  })
  .strict();

const lineInput = z
  .object({
    description: z.string().trim().min(1).max(500),
    itemType: z.enum(['EGS', 'GS1']),
    itemCode: z.string().trim().min(1).max(100),
    unitType: z.string().trim().min(1).max(10),
    quantity: z.string().trim().regex(/^\d{1,13}(\.\d{1,5})?$/, 'quantity is a decimal with at most five places'),
    unitPrice: z.string().trim().regex(/^\d{1,13}(\.\d{1,5})?$/, 'unit price is a decimal with at most five places'),
    discountRate: z.string().trim().regex(/^\d{1,3}(\.\d{1,5})?$/).nullable().optional(),
    discountAmount: z.string().trim().regex(/^\d{1,13}(\.\d{1,5})?$/).nullable().optional(),
    /** The code this factory configured; the rate comes from that configuration, never from the caller. */
    taxCode: z.string().trim().regex(/^T([1-9]|1[0-9]|20)$/),
    taxSubtype: z.string().trim().max(10).nullable().optional(),
    fixedTaxAmount: z.string().trim().regex(/^\d{1,13}(\.\d{1,5})?$/).nullable().optional(),
    internalCode: z.string().trim().max(100).nullable().optional(),
  })
  .strict();

export const invoiceDataInput = z
  .object({
    receiver: z
      .object({
        type: z.enum(['B', 'P', 'F']),
        id: z.string().trim().min(1).max(30),
        name: z.string().trim().min(1).max(200),
        address: receiverAddress,
      })
      .strict(),
    invoiceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    paymentTerms: z.string().trim().max(500).nullable().optional(),
    lines: z.array(lineInput).min(1).max(200),
  })
  .strict();

export type InvoiceDataInput = z.infer<typeof invoiceDataInput>;

/** The paper, as the invoice work needs it. */
export interface EtaPaper {
  readonly id: string;
  readonly siteId: string;
  readonly number: string | null;
  readonly status: string;
  readonly amount: string | null;
  readonly summary: string;
  readonly creatorId: string;
}

const toPaper = (row: DocumentRow): EtaPaper => ({
  id: row.id,
  siteId: row.siteId,
  number: row.number,
  status: row.status,
  amount: row.amount,
  summary: row.summary,
  creatorId: row.creatorId,
});

/**
 * Builds the ETA invoice that belongs to one paper, from what the paper says and what the company
 * configured. Nothing in here supplies a value of its own: the issuer comes from the factory's ETA
 * profile, the tax rate from the factory's tax code table, the receiver and the lines from the
 * paper, and the total is checked against the paper's own amount before anything is signed.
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

export class EtaInvoiceService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly eta: EtaRepository,
    private readonly documents: DocumentRepository,
    private readonly audit: AuditRepository,
    /** Written on every invoice line; see INSTALLATION_CURRENCY for why ETA keeps the default. */
    private readonly installationCurrency: string = DEFAULT_INSTALLATION_CURRENCY,
  ) {}

  /**
   * Read the paper first: a person who cannot see it is told it does not exist, not that they may not
   * work on e-invoices - a 403 before the 404 confirms existence for any id someone tries, which turns
   * the endpoint into an enumeration oracle. Only then the capability, with the paper in hand.
   */
  private async load(p: Principal, documentId: string): Promise<EtaPaper> {
    const row = await this.documents.get(this.pool, documentId);
    if (!row) throw notFound('Document not found');
    if (!hasSiteAccess(p, row.siteId)) throw notFound('Document not found');
    if (!can(p, 'documents.etaInvoice', row.siteId, factsOf(row))) {
      throw capabilityRefusal(p, 'documents.etaInvoice', 'Not allowed to work on e-invoices', row.siteId, factsOf(row));
    }
    return toPaper(row);
  }

  /** Who may change the invoice data on a paper: its writer while it is still theirs to edit, and finance. */
  private assertEditable(p: Principal, paper: EtaPaper): void {
    if (paper.status !== 'DRAFT' && paper.status !== 'RETURNED') {
      throw conflict('The invoice data can only change while the paper is a draft or has been returned');
    }
    if (paper.creatorId !== p.id && !can(p, 'documents.etaSubmit')) {
      throw forbidden('Only the account that wrote the paper, or finance, can enter its invoice data');
    }
  }

  /** Everything entered on the paper for ETA, with the document Flow built if there is one. */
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

  /**
   * Records the receiver and the line items from the paper. A tax rate is taken from the factory's
   * configured code, so a line cannot carry a rate the company never entered.
   */
  async saveData(p: Principal, documentId: string, input: InvoiceDataInput): Promise<void> {
    const paper = await this.load(p, documentId);
    this.assertEditable(p, paper);

    const profile = await this.eta.profile(this.pool, paper.siteId);
    if (!profile) {
      throw conflict('This factory has no ETA identity yet: an administrator has to enter its registration number, activity code and address first');
    }

    const lines: EtaLineRow[] = [];
    for (const [index, line] of input.lines.entries()) {
      const subtype = line.taxSubtype ?? '';
      const configured = await this.eta.taxCode(this.pool, paper.siteId, line.taxCode, subtype);
      if (!configured || !configured.active) {
        throw invalid(`Line ${index + 1} uses tax code ${line.taxCode}${subtype ? `/${subtype}` : ''}, which this factory has not configured`, {
          [`lines.${index}.taxCode`]: 'not configured for this factory',
        });
      }
      lines.push({
        lineNo: index + 1,
        description: line.description,
        itemType: line.itemType,
        itemCode: line.itemCode,
        unitType: line.unitType,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        discountRate: line.discountRate ?? null,
        discountAmount: line.discountAmount ?? null,
        taxCode: line.taxCode,
        taxSubtype: subtype,
        taxRate: configured.rate,
        fixedTaxAmount: line.fixedTaxAmount ?? null,
        internalCode: line.internalCode ?? null,
      });
    }

    const party: EtaPartyRow = {
      receiverType: input.receiver.type,
      receiverId: input.receiver.id,
      receiverName: input.receiver.name,
      country: input.receiver.address.country,
      governate: input.receiver.address.governate,
      regionCity: input.receiver.address.regionCity,
      street: input.receiver.address.street,
      buildingNumber: input.receiver.address.buildingNumber,
      postalCode: input.receiver.address.postalCode ?? null,
      floor: input.receiver.address.floor ?? null,
      room: input.receiver.address.room ?? null,
      landmark: input.receiver.address.landmark ?? null,
      additionalInformation: input.receiver.address.additionalInformation ?? null,
      paymentTerms: input.paymentTerms ?? null,
      invoiceDate: input.invoiceDate,
    };

    await withTransaction(this.pool, async (tx) => {
      const existing = await this.eta.document(tx, documentId);
      if (existing && existing.status !== 'generated') {
        throw conflict('This paper already has a signed invoice document: change the paper, not the invoice');
      }
      await this.eta.saveParty(tx, documentId, party, p.id);
      await this.eta.replaceLines(tx, documentId, lines);
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'document_invoice',
        entityId: documentId,
        action: 'update',
        before: null,
        after: { receiver: input.receiver, invoiceDate: input.invoiceDate, lines: input.lines },
      });
    });
  }

  /**
   * Builds the document, checks it against ETA's rules, and stores it with the hash that will be
   * signed. The total must equal the paper's own amount: an invoice that disagrees with the paper
   * it came from is a mistake, not a new document.
   */
  async generate(p: Principal, documentId: string, now = new Date()) {
    const paper = await this.load(p, documentId);
    this.assertEditable(p, paper);

    const [profile, party, lines] = await Promise.all([
      this.eta.profile(this.pool, paper.siteId),
      this.eta.party(this.pool, documentId),
      this.eta.lines(this.pool, documentId),
    ]);
    if (!profile) throw conflict('This factory has no ETA identity yet: an administrator has to enter it first');
    if (!party) throw conflict('The receiver of this invoice has not been entered yet');
    if (lines.length === 0) throw conflict('This invoice has no lines yet');

    const invoiceLines: InvoiceLineInput[] = [];
    for (const line of lines) {
      const configured = await this.eta.taxCode(this.pool, paper.siteId, line.taxCode, line.taxSubtype);
      if (!configured || !configured.active) {
        throw conflict(`Line ${line.lineNo} uses tax code ${line.taxCode}, which this factory no longer has configured`);
      }
      if (parseDecimal(configured.rate, 'rate') !== parseDecimal(line.taxRate, 'rate')) {
        throw conflict(`The rate for ${line.taxCode} changed after this paper was written: re-enter the lines, so the invoice carries the rate the paper was agreed on`);
      }
      invoiceLines.push({
        description: line.description,
        itemType: line.itemType,
        itemCode: line.itemCode,
        unitType: line.unitType,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        discountRate: line.discountRate,
        discountAmount: line.discountAmount,
        taxCode: line.taxCode,
        taxSubtype: line.taxSubtype,
        taxRate: line.taxRate,
        fixedTaxAmount: line.fixedTaxAmount,
        internalCode: line.internalCode,
      });
    }

    const receiver: ReceiverInput = {
      type: party.receiverType,
      id: party.receiverId,
      name: party.receiverName,
      address: {
        country: party.country,
        governate: party.governate,
        regionCity: party.regionCity,
        street: party.street,
        buildingNumber: party.buildingNumber,
        postalCode: party.postalCode ?? undefined,
        floor: party.floor ?? undefined,
        room: party.room ?? undefined,
        landmark: party.landmark ?? undefined,
        additionalInformation: party.additionalInformation ?? undefined,
      },
    };

    const issuedAt = new Date(`${party.invoiceDate}T00:00:00Z`);
    if (Number.isNaN(issuedAt.getTime())) throw invalid('The invoice date is not a date');

    const built = buildEtaInvoice({
      currency: this.installationCurrency,
      issuer: {
        rin: profile.rin,
        name: profile.name,
        activityCode: profile.activityCode,
        branchId: profile.branchId,
        address: {
          country: profile.country,
          governate: profile.governate,
          regionCity: profile.regionCity,
          street: profile.street,
          buildingNumber: profile.buildingNumber,
          postalCode: profile.postalCode ?? undefined,
          floor: profile.floor ?? undefined,
          room: profile.room ?? undefined,
          landmark: profile.landmark ?? undefined,
          additionalInformation: profile.additionalInformation ?? undefined,
        },
      },
      receiver,
      issuedAt,
      // The paper is numbered when it is submitted, so a draft has no number yet. The reference ETA
      // maps back has to be stable across signing and submission, so it falls back to the paper's id.
      internalId: `${profile.serialPrefix ?? ''}${paper.number ?? paper.id}`,
      lines: invoiceLines,
      paymentTerms: party.paymentTerms,
    });

    const violations = checkInvoice(built.invoice, { now, currency: this.installationCurrency });
    if (violations.length > 0) {
      throw invalid('The invoice does not pass ETA\u2019s rules yet', Object.fromEntries(violations.map((v) => [v.field, v.message])));
    }

    if (paper.amount !== null) {
      const paperAmount = parseDecimal(paper.amount, 'amount');
      if (paperAmount !== built.total) {
        throw invalid(`The invoice totals ${formatDecimal(built.total)} but the paper is ${formatDecimal(paperAmount)}: the two have to agree`);
      }
    } else {
      throw conflict('The paper has no amount, so there is nothing for the invoice total to agree with');
    }

    const payload = JSON.stringify(built.invoice);
    const hash = canonicalHash(payload);
    const existing = await this.eta.document(this.pool, documentId);
    const internalUuid = existing?.internalUuid ?? randomUUID();

    await withTransaction(this.pool, async (tx) => {
      const current = await this.eta.document(tx, documentId);
      if (current && current.status !== 'generated') {
        throw conflict('This paper already has a signed invoice document: change the paper, not the invoice');
      }
      await this.eta.saveGenerated(tx, {
        documentId,
        internalUuid,
        environment: profile.environment,
        payload,
        canonicalHash: hash,
      });
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'eta_document',
        entityId: documentId,
        action: 'generate',
        before: null,
        after: { internalUuid, environment: profile.environment, canonicalHash: hash, total: formatDecimal(built.total) },
      });
    });

    return {
      internalUuid,
      status: 'generated' as const,
      environment: profile.environment,
      canonicalHash: hash,
      total: formatDecimal(built.total),
      taxTotals: [...built.taxTotals.entries()].map(([taxType, amount]) => ({ taxType, amount: formatDecimal(amount) })),
      violations: [],
      qr: qrPayload({ etaUuid: null, longId: null, template: profile.verificationUrlTemplate }),
    };
  }
}
