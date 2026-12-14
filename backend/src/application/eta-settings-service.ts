import type pg from 'pg';
import { z } from 'zod';
import { conflict, forbidden, invalid, notFound } from '../shared/errors.js';
import { can } from '../domain/capabilities.js';
import { hasSiteAccess, type Principal } from '../domain/authorization.js';
import { taxTypeRule } from '../domain/eta/invoice.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { EtaRepository } from '../infrastructure/repositories/eta-repository.js';
import type { IntegrationSecret } from '../infrastructure/security/integration-secret.js';
import type { EtaEnvironment } from './eta-ports.js';

const address = z
  .object({
    country: z.literal('EG'),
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

export const issuerProfileInput = z
  .object({
    rin: z.string().trim().regex(/^[0-9]{9}$/, 'the registration number is nine digits'),
    name: z.string().trim().min(1).max(200),
    activityCode: z.string().trim().regex(/^[0-9]{4}$/, 'the activity code is four digits'),
    branchId: z.string().trim().min(1).max(10),
    /** What Flow puts in front of the paper's number in the reference ETA keeps. Empty means none. */
    serialPrefix: z.string().trim().max(10).nullable().optional(),
    address,
    environment: z.enum(['preproduction', 'production']),
    /** The ERP system's client id is not a secret and may be shown back. */
    clientId: z.string().trim().min(1).max(200).nullable().optional(),
    /**
     * The client secret is written once and never read back. Omitting it leaves the stored one in
     * place; sending null clears both the id and the secret.
     */
    clientSecret: z.string().min(1).max(4000).nullable().optional(),
    verificationUrlTemplate: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

export const taxCodeInput = z
  .object({
    code: z.string().trim().regex(/^T([1-9]|1[0-9]|20)$/),
    subtype: z.string().trim().max(10).default(''),
    nameEn: z.string().trim().min(1).max(120),
    nameAr: z.string().trim().min(1).max(120),
    rate: z.number().min(0).max(999),
    active: z.boolean().default(true),
  })
  .strict();

export type IssuerProfileInput = z.infer<typeof issuerProfileInput>;
export type TaxCodeInput = z.infer<typeof taxCodeInput>;

/** What the ETA client needs to call the Tax Authority. Never leaves the server. */
export interface EtaClientCredentials {
  clientId: string;
  clientSecret: string;
  environment: EtaEnvironment;
}

/**
 * A factory's ETA identity and the tax codes it may charge, entered by an administrator.
 *
 * A fresh installation has none of this, and nothing here has a default: an invoice cannot be
 * generated until someone enters the company's own registration number, activity code, branch and
 * address, and the rate it actually charges. That is deliberate, because a guessed tax rate is a
 * wrong tax return.
 */
export class EtaSettingsService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly eta: EtaRepository,
    private readonly audit: AuditRepository,
    private readonly secrets: IntegrationSecret,
  ) {}

  private requireAdmin(p: Principal, siteId: string): void {
    if (!can(p, 'admin.eta')) throw forbidden('Only the CFO, the GM or an administrator can configure e-invoicing');
    if (!hasSiteAccess(p, siteId)) throw forbidden('That factory is not one this account can reach');
  }

  private requireReader(p: Principal, siteId: string): void {
    if (!can(p, 'documents.etaInvoice')) throw forbidden('Not allowed to work on e-invoices');
    if (!hasSiteAccess(p, siteId)) throw forbidden('That factory is not one this account can reach');
  }

  /** The profile as an administrator may see it: the secret is replaced by whether one is stored. */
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

  async saveProfile(p: Principal, siteId: string, input: IssuerProfileInput): Promise<void> {
    this.requireAdmin(p, siteId);
    const before = await this.eta.profile(this.pool, siteId);

    let sealed = before?.clientSecretSealed ?? null;
    if (input.clientSecret === null) {
      sealed = null;
    } else if (typeof input.clientSecret === 'string') {
      if (!this.secrets.available) {
        throw conflict('This installation cannot store a secret: set INTEGRATION_SECRET_KEY and try again');
      }
      sealed = this.secrets.seal(input.clientSecret);
    }

    const clientId = input.clientId === null ? null : (input.clientId ?? before?.clientId ?? null);
    if ((clientId === null) !== (sealed === null)) {
      throw invalid('A client id and a client secret are stored together: send both, or clear both');
    }

    await withTransaction(this.pool, async (tx) => {
      await this.eta.saveProfile(
        tx,
        siteId,
        {
          rin: input.rin,
          name: input.name,
          activityCode: input.activityCode,
          branchId: input.branchId,
          serialPrefix: input.serialPrefix?.trim() ? input.serialPrefix.trim() : null,
          country: input.address.country,
          governate: input.address.governate,
          regionCity: input.address.regionCity,
          street: input.address.street,
          buildingNumber: input.address.buildingNumber,
          postalCode: input.address.postalCode ?? null,
          floor: input.address.floor ?? null,
          room: input.address.room ?? null,
          landmark: input.address.landmark ?? null,
          additionalInformation: input.address.additionalInformation ?? null,
          clientId,
          clientSecretSealed: sealed,
          environment: input.environment,
          verificationUrlTemplate: input.verificationUrlTemplate ?? null,
        },
        p.id,
      );
      // The secret is never written to the audit trail: only the fact that one was set.
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'eta_issuer_profile',
        entityId: siteId,
        action: before ? 'update' : 'create',
        before: before ? { ...before, clientSecretSealed: before.clientSecretSealed ? 'set' : null } : null,
        after: {
          ...input,
          clientSecret: typeof input.clientSecret === 'string' ? 'set' : input.clientSecret === null ? null : 'unchanged',
        },
      });
    });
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

  /** The credentials the submission client uses. Server-side only: no route returns this. */
  async clientCredentials(siteId: string): Promise<EtaClientCredentials | null> {
    const row = await this.eta.profile(this.pool, siteId);
    if (!row?.clientId || !row.clientSecretSealed) return null;
    const clientSecret = this.secrets.open(row.clientSecretSealed);
    if (!clientSecret) return null;
    return { clientId: row.clientId, clientSecret, environment: row.environment };
  }
}
