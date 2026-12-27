import type pg from 'pg';
import type { Principal } from '../domain/authorization.js';
import type { PasswordHasher } from './ports.js';
import type { RoleClaimRepository, SetupCodeRepository } from '../infrastructure/repositories/role-claim-repository.js';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { RefreshTokenRepository } from '../infrastructure/repositories/refresh-token-repository.js';
import type { PaperPermissionRepository } from '../infrastructure/repositories/paper-permission-repository.js';
import type { AccessUser, CapabilityOverrideInput, StoredOverride } from './account-core.js';
import { AccountRegistrationService } from './account-registration-service.js';
import { AccountProfileService } from './account-profile-service.js';
import { AccountAccessService } from './account-access-service.js';
import { AccountCapabilityService } from './account-capability-service.js';
import { AccountLifecycleService } from './account-lifecycle-service.js';
import { AccountCommunicationService } from './account-communication-service.js';
import type { PrivilegeApplier, PrivilegeChangeService } from './privilege-change-service.js';
import { requirePrivilege, type PendingPrivilegeOutcome } from './privilege-outcome.js';
import type { AccountSetStatus } from '../domain/account-status.js';
import { accountAccessPrivilegeApplier } from './account-access-privilege.js';
import type { SiteService } from './site-service.js';

export { sniffImage, WRITE_CAPS, type AccessUser, type CapabilityOverrideInput, type StoredOverride } from './account-core.js';

/**
 * Accounts: self-registration, profile, photo, directory and the access grants
 * for new accounts.
 *
 * Entry point only: the work lives in the focused services this delegates to
 * (registration, profile, access, capabilities, lifecycle, communication).
 * The public surface is unchanged.
 */
export class AccountService {
  private readonly registration: AccountRegistrationService;
  private readonly profile: AccountProfileService;
  private readonly access: AccountAccessService;
  private readonly capabilities: AccountCapabilityService;
  private readonly lifecycle: AccountLifecycleService;
  private readonly communication: AccountCommunicationService;

  constructor(
    pool: pg.Pool,
    audit: AuditRepository,
    avatarMaxBytes: number,
    hasher: PasswordHasher,
    notifications: NotificationRepository,
    roleClaims: RoleClaimRepository,
    setupCodes: SetupCodeRepository,
    refreshTokens: RefreshTokenRepository,
    paperGrants: PaperPermissionRepository,
    private readonly privilege?: PrivilegeChangeService,
  ) {
    this.registration = new AccountRegistrationService(pool, audit, avatarMaxBytes, hasher, notifications, roleClaims, setupCodes, refreshTokens);
    this.profile = new AccountProfileService(pool, audit, avatarMaxBytes, hasher, notifications, roleClaims, setupCodes, refreshTokens);
    this.access = new AccountAccessService(pool, audit, avatarMaxBytes, hasher, notifications, roleClaims, setupCodes, refreshTokens, paperGrants, privilege);
    this.capabilities = new AccountCapabilityService(pool, audit, avatarMaxBytes, hasher, notifications, roleClaims, setupCodes, refreshTokens, privilege);
    this.lifecycle = new AccountLifecycleService(pool, audit, avatarMaxBytes, hasher, notifications, roleClaims, setupCodes, refreshTokens, privilege);
    this.communication = new AccountCommunicationService(pool, audit, avatarMaxBytes, hasher, notifications, roleClaims, setupCodes, refreshTokens);
  }

  register(input: { fullName: string; email: string; password: string; departmentId?: string | undefined; jobTitle: string; locale?: 'en' | 'ar' | undefined; roleCode?: string | undefined; siteId?: string | undefined; activationCode?: string | undefined }): Promise<{ id: string; publicId: string } | null> {
    return this.registration.register(input);
  }

  registrationOptions(): Promise<{
    departments: { id: string; siteId: string; siteCode: string; nameEn: string; nameAr: string }[];
    sites: { id: string; code: string; nameEn: string; nameAr: string }[];
    roles: { code: string; nameEn: string; nameAr: string }[];
    takenSiteIds: string[];
    takenDepartmentIds: string[];
    administratorNeedsCode: boolean;
  }> {
    return this.registration.registrationOptions();
  }

  updateProfile(
    p: Principal,
    input: { fullName?: string | undefined; locale?: 'en' | 'ar' | undefined; theme?: 'light' | 'dark' | 'reference' | undefined; accent?: 'steel' | 'cobalt' | 'clay' | undefined; jobTitle?: string | null | undefined; phone?: string | null | undefined },
  ): Promise<void> {
    return this.profile.updateProfile(p, input);
  }

  /** The signed-in account's own onboarding state; there is no other account it can name. */
  setOnboarding(p: Principal, completed: boolean): Promise<{ onboardingCompletedAt: string | null }> {
    return this.profile.setOnboarding(p, completed);
  }

  guideState(p: Principal): Promise<{ pendingGuideRoles: string[]; guideSeenRoles: string[] }> {
    return this.profile.guideState(p);
  }

  ackGuides(p: Principal, roleCodes: readonly string[]): Promise<{ pendingGuideRoles: string[]; guideSeenRoles: string[] }> {
    return this.profile.ackGuides(p, roleCodes);
  }

  setAvatar(p: Principal, data: Buffer): Promise<void> {
    return this.profile.setAvatar(p, data);
  }

  removeAvatar(p: Principal): Promise<void> {
    return this.profile.removeAvatar(p);
  }

  avatar(p: Principal, userId: string): Promise<{ data: Buffer; mime: string } | null> {
    return this.profile.avatar(p, userId);
  }

  directory(p: Principal): Promise<{ id: string; publicId: string; fullName: string; hasAvatar: boolean }[]> {
    return this.profile.directory(p);
  }

  accessOptions(p: Principal): Promise<{ types: { code: string; nameEn: string; nameAr: string }[]; sites: { id: string; code: string; nameEn: string; nameAr: string }[]; departments: { id: string; siteId: string; nameEn: string; nameAr: string }[] }> {
    return this.access.accessOptions(p);
  }

  listAccess(p: Principal): Promise<AccessUser[]> {
    return this.access.listAccess(p);
  }

  setAccess(p: Principal, userId: string, input: { typeCodes: string[]; siteIds: string[]; roleCodes?: string[] | undefined; departmentId?: string | null | undefined }): Promise<PendingPrivilegeOutcome | null> {
    return this.access.setAccess(p, userId, input);
  }

  applyAccess(tx: pg.PoolClient, p: Principal, userId: string, input: { typeCodes: string[]; siteIds: string[]; roleCodes?: string[] | undefined; departmentId?: string | null | undefined }): Promise<void> {
    return this.access.applyAccess(tx, p, userId, input);
  }

  listCapabilityOverrides(p: Principal, userId: string): Promise<StoredOverride[]> {
    return this.capabilities.listCapabilityOverrides(p, userId);
  }

  setCapabilityOverrides(p: Principal, userId: string, overrides: CapabilityOverrideInput[]): Promise<PendingPrivilegeOutcome | null> {
    return this.capabilities.setCapabilityOverrides(p, userId, overrides);
  }

  applyCapabilityOverrides(tx: pg.PoolClient, p: Principal, userId: string, overrides: CapabilityOverrideInput[]): Promise<void> {
    return this.capabilities.applyCapabilityOverrides(tx, p, userId, overrides);
  }

  setReadOnly(p: Principal, userId: string, on: boolean): Promise<PendingPrivilegeOutcome | null> {
    return this.capabilities.setReadOnly(p, userId, on);
  }

  accountAccessApplier(site: () => SiteService): PrivilegeApplier {
    return accountAccessPrivilegeApplier({ account: this.access, lifecycle: this.lifecycle, site }, requirePrivilege(this.privilege));
  }

  capabilityApplier(): PrivilegeApplier {
    return this.capabilities.privilegeApplier();
  }

  setStatus(p: Principal, userId: string, status: AccountSetStatus): Promise<PendingPrivilegeOutcome | null> {
    return this.lifecycle.setStatus(p, userId, status);
  }

  deleteUser(p: Principal, userId: string): Promise<void> {
    return this.lifecycle.deleteUser(p, userId);
  }

  ownAudit(p: Principal, limit?: number): Promise<{ id: string; action: string; entity: string; entityId: string | null; at: string }[]> {
    return this.lifecycle.ownAudit(p, limit);
  }

  announce(p: Principal, input: { siteId?: string | undefined; title: string; body: string }): Promise<{ sent: number }> {
    return this.communication.announce(p, input);
  }

  requestDelegation(p: Principal, input: { delegateId?: string | undefined; note: string }): Promise<{ sent: number }> {
    return this.communication.requestDelegation(p, input);
  }
}
