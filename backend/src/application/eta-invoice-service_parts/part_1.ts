import { randomUUID } from 'node:crypto';
import { conflict, invalid } from '../../shared/errors.js';
import { type Principal } from '../../domain/authorization.js';
import { canonicalHash } from '../../domain/eta/canonical.js';
import { checkInvoice } from '../../domain/eta/checks.js';
import { formatDecimal, parseDecimal } from '../../domain/eta/decimal.js';
import { buildEtaInvoice, type InvoiceLineInput, type ReceiverInput } from '../../domain/eta/invoice.js';
import { qrPayload } from '../../domain/eta/qr.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { EtaInvoiceService } from './part_0.js';

const __proto_EtaInvoiceService_generate: EtaInvoiceService['generate'] = async function(this: EtaInvoiceService, p: Principal, documentId: string, now = new Date()) {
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
  };
try { EtaInvoiceService.prototype.generate = __proto_EtaInvoiceService_generate; } catch { queueMicrotask(() => { EtaInvoiceService.prototype.generate = __proto_EtaInvoiceService_generate; }); }
