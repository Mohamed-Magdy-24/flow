import { __EtaSettingsService_saveProfile as __delegate_EtaSettingsService_saveProfile } from './issuer-profile-and-tax-codes.js';
import type pg from 'pg';
import { forbidden, notFound } from '../../shared/errors.js';
import { can } from '../../domain/capabilities.js';
import { hasSiteAccess, type Principal } from '../../domain/authorization.js';
import { taxTypeRule } from '../../domain/eta/invoice.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';
import type { EtaRepository } from '../../infrastructure/repositories/eta-repository.js';
import type { IntegrationSecret } from '../../infrastructure/security/integration-secret.js';

import type { TaxCodeInput, EtaClientCredentials, IssuerProfileInput } from './issuer-profile-and-tax-codes.js';

export class EtaSettingsService {
constructor(
     readonly pool: pg.Pool,
     readonly eta: EtaRepository,
     readonly audit: AuditRepository,
     readonly secrets: IntegrationSecret,
  ) {}
 requireAdmin(p: Principal, siteId: string): void {
    if (!can(p, 'admin.eta')) throw forbidden('Only the CFO, the GM or an administrator can configure e-invoicing');
    if (!hasSiteAccess(p, siteId)) throw forbidden('That factory is not one this account can reach');
  }
 requireReader(p: Principal, siteId: string): void {
    if (!can(p, 'documents.etaInvoice')) throw forbidden('Not allowed to work on e-invoices');
    if (!hasSiteAccess(p, siteId)) throw forbidden('That factory is not one this account can reach');
  }
async profile(p: Principal, siteId: string) {
    this.requireReader(p, siteId);
    const row = await this.eta.profile(this.pool, siteId);
    if (!row) return { configured: false as const, siteId };
    return {
      configured: true as const,
      siteId: row.siteId,
      rin: row.rin,
      name: row.name,
      activityCode: row.activityCode,
      branchId: row.branchId,
      serialPrefix: row.serialPrefix,
      address: {
        country: row.country,
        governate: row.governate,
        regionCity: row.regionCity,
        street: row.street,
        buildingNumber: row.buildingNumber,
        postalCode: row.postalCode,
        floor: row.floor,
        room: row.room,
        landmark: row.landmark,
        additionalInformation: row.additionalInformation,
      },
      environment: row.environment,
      clientId: row.clientId,
      hasClientSecret: row.clientSecretSealed !== null,
      verificationUrlTemplate: row.verificationUrlTemplate,
      updatedAt: row.updatedAt,
    };
  }
async taxCodes(p: Principal, siteId: string) {
    this.requireReader(p, siteId);
    return this.eta.taxCodes(this.pool, siteId);
  }
async saveTaxCode(p: Principal, siteId: string, input: TaxCodeInput): Promise<void> {
    this.requireAdmin(p, siteId);
    // The code must be one this build knows how to put on a line; ETA's own table is the source.
    taxTypeRule(input.code);
    await withTransaction(this.pool, async (tx) => {
      const before = await this.eta.taxCode(tx, siteId, input.code, input.subtype);
      await this.eta.saveTaxCode(tx, siteId, {
        code: input.code,
        subtype: input.subtype,
        nameEn: input.nameEn,
        nameAr: input.nameAr,
        rate: input.rate.toFixed(5),
        active: input.active,
      });
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'eta_tax_code',
        // The audit trail keys an entry by a uuid, so it is the factory; the code and subtype are in the payload.
        entityId: siteId,
        action: before ? 'update' : 'create',
        before,
        after: input,
      });
    });
  }
async deleteTaxCode(p: Principal, siteId: string, code: string, subtype: string): Promise<void> {
    this.requireAdmin(p, siteId);
    await withTransaction(this.pool, async (tx) => {
      const before = await this.eta.taxCode(tx, siteId, code, subtype);
      if (!before) throw notFound('That tax code is not configured for this factory');
      await this.eta.deleteTaxCode(tx, siteId, code, subtype);
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'eta_tax_code',
        entityId: siteId,
        action: 'delete',
        before,
        after: null,
      });
    });
  }
async clientCredentials(siteId: string): Promise<EtaClientCredentials | null> {
    const row = await this.eta.profile(this.pool, siteId);
    if (!row?.clientId || !row.clientSecretSealed) return null;
    const clientSecret = this.secrets.open(row.clientSecretSealed);
    if (!clientSecret) return null;
    return { clientId: row.clientId, clientSecret, environment: row.environment };
  }

  saveProfile(p: Principal, siteId: string, input: IssuerProfileInput): Promise<void> { return __delegate_EtaSettingsService_saveProfile.call(this, p, siteId, input); }
}

