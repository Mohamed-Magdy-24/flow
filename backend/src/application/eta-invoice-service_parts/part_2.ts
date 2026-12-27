import { z } from 'zod';
import { conflict, invalid } from '../../shared/errors.js';
import type { PaperFacts } from '../../domain/rules/condition.js';
import { type Principal } from '../../domain/authorization.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import type { DocumentRow } from '../../infrastructure/repositories/document-repository.js';
import type { EtaLineRow, EtaPartyRow } from '../../infrastructure/repositories/eta-repository.js';
import { EtaInvoiceService } from './part_0.js';

const __proto_EtaInvoiceService_saveData: EtaInvoiceService['saveData'] = async function(this: EtaInvoiceService, p: Principal, documentId: string, input: InvoiceDataInput) {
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
  };
try { EtaInvoiceService.prototype.saveData = __proto_EtaInvoiceService_saveData; } catch { queueMicrotask(() => { EtaInvoiceService.prototype.saveData = __proto_EtaInvoiceService_saveData; }); }

export const receiverAddress = z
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

export const lineInput = z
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

export interface EtaPaper {
  readonly id: string;
  readonly siteId: string;
  readonly number: string | null;
  readonly status: string;
  readonly amount: string | null;
  readonly summary: string;
  readonly creatorId: string;
}

export const toPaper = (row: DocumentRow): EtaPaper => ({
  id: row.id,
  siteId: row.siteId,
  number: row.number,
  status: row.status,
  amount: row.amount,
  summary: row.summary,
  creatorId: row.creatorId,
});

export const factsOf = (row: { id: string; siteId: string; departmentId: string | null; docTypeId: string; status: string; creatorId: string; amount?: string | null; currentStep?: number | null }): PaperFacts => ({
  id: row.id,
  siteId: row.siteId,
  departmentId: row.departmentId,
  documentTypeId: row.docTypeId,
  status: row.status,
  creatorId: row.creatorId,
  amount: row.amount === null || row.amount === undefined ? null : Number(row.amount),
  stepNo: row.currentStep ?? null,
});
