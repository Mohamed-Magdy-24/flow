import type pg from 'pg';
import type { PasswordHasher } from './ports.js';
import type { RoleClaimRepository, SetupCodeRepository } from '../infrastructure/repositories/role-claim-repository.js';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import { RefreshTokenRepository } from '../infrastructure/repositories/refresh-token-repository.js';

/** Returns the image type from magic bytes; never trusts the client's content type. */
export function sniffImage(buf: Buffer): 'image/png' | 'image/jpeg' | 'image/webp' | null {
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 12 && buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}

export interface AccessUser {
  id: string;
  publicId: string;
  fullName: string;
  email: string;
  roleCodes: string[];
  siteIds: string[];
  typeCodes: string[];
  createdAt: string;
  hasAvatar: boolean;
  departmentId: string | null;
}

export interface CapabilityOverrideInput {
  key: string;
  effect: 'allow' | 'deny';
  siteId?: string | undefined;
  departmentId?: string | undefined;
  /** ISO timestamp; the override stops applying after it. */
  expiresAt?: string | undefined;
}

export interface StoredOverride {
  key: string;
  effect: 'allow' | 'deny';
  siteId: string | null;
  departmentId: string | null;
  expiresAt: string | null;
}

export const WRITE_CAPS: string[] = ['documents.create', 'documents.approve', 'documents.pay', 'documents.purchase', 'documents.cancel', 'documents.editAfterSubmit', 'documents.deleteDraft', 'documents.createOnBehalf', 'documents.forward', 'files.upload', 'files.downloadBulk', 'archive.upload', 'tracking.paper', 'tracking.transfer', 'tracking.reminders', 'communication.chat', 'communication.dm', 'communication.dmAnyone', 'communication.announce', 'approvals.reassign', 'approvals.bulkApprove'];

/**
 * Shared dependencies for the account services. Every account service extends
 * this; the public entry point is the AccountService facade, which delegates
 * to the focused services (registration, profile, access, capabilities,
 * lifecycle, communication).
 */
export abstract class AccountCore {
  constructor(
    protected readonly pool: pg.Pool,
    protected readonly audit: AuditRepository,
    protected readonly avatarMaxBytes: number,
    protected readonly hasher: PasswordHasher,
    protected readonly notifications: NotificationRepository,
    protected readonly roleClaims: RoleClaimRepository,
    protected readonly setupCodes: SetupCodeRepository,
    protected readonly refreshTokens: RefreshTokenRepository = new RefreshTokenRepository(),
  ) {}
}
