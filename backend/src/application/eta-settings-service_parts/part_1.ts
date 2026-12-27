import { z } from 'zod';
import { conflict, invalid } from '../../shared/errors.js';
import { type Principal } from '../../domain/authorization.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import type { EtaEnvironment } from '../eta-ports.js';
import { EtaSettingsService } from './part_0.js';

const __proto_EtaSettingsService_saveProfile: EtaSettingsService['saveProfile'] = async function(this: EtaSettingsService, p: Principal, siteId: string, input: IssuerProfileInput) {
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
  };
try { EtaSettingsService.prototype.saveProfile = __proto_EtaSettingsService_saveProfile; } catch { queueMicrotask(() => { EtaSettingsService.prototype.saveProfile = __proto_EtaSettingsService_saveProfile; }); }

export const address = z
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

export interface EtaClientCredentials {
  clientId: string;
  clientSecret: string;
  environment: EtaEnvironment;
}
