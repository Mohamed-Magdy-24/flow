import { api, fetchBlobUrl, uploadFile } from '.././client';
import type { Profile } from '.././types';

export interface MePatch {
  fullName?: string; jobTitle?: string | null; phone?: string | null; locale?: string;
  theme?: 'light' | 'dark' | 'reference'; accent?: 'steel' | 'cobalt' | 'clay';
}
export interface SessionRowDto { id: string; startedAt: string; lastActiveAt: string; current: boolean }
export interface TotpStatusDto { enabled: boolean; enabledAt: string | null; recoveryCodesLeft: number; enrollmentPending: boolean }
export interface TotpEnrollmentDto { secret: string; otpauthUri: string; qrModules: string[]; expiresInSeconds: number }
export interface DirectoryPersonDto { id: string; fullName: string }
export interface MyAuditRowDto { id: string; action: string; entity: string; entityId: string | null; at: string }
export interface OidcStatusDto { enabled: boolean; label: string | null }
export interface RegistrationOptionsDto {
  departments: { id: string; siteId: string; siteCode: string; nameEn: string; nameAr: string }[];
  sites: { id: string; code: string; nameEn: string; nameAr: string }[];
  roles: { code: string; nameEn: string; nameAr: string }[];
  takenSiteIds: string[]; takenDepartmentIds: string[]; administratorNeedsCode: boolean;
}

/** profileQueries — the signed-in account, its sessions, 2FA and sign-in reads. */
export const profileQueries = {
  me: () => api<Profile>('/me'),
  updateMe: (body: MePatch) => api('/me', { method: 'PATCH', body }),
  uploadAvatar: (file: File) => uploadFile('/me/avatar', file),
  deleteAvatar: () => api('/me/avatar', { method: 'DELETE' }),
  userAvatarBlob: (userId: string | undefined) => fetchBlobUrl(`/users/${userId}/avatar`),
  mySignatureBlob: () => fetchBlobUrl('/me/signature'),
  mySignatureImageBlob: (id: string) => fetchBlobUrl(`/me/signatures/${encodeURIComponent(id)}/image`),
  directory: () => api<{ items: DirectoryPersonDto[] }>('/directory'),
  myAudit: () => api<{ items: MyAuditRowDto[] }>('/me/audit'),
  ackGuides: (roleCodes: string[]) => api('/me/guides/ack', { method: 'POST', body: { roleCodes } }),
  sessions: () => api<{ items: SessionRowDto[] }>('/me/sessions'),
  singleSession: () => api<{ enabled: boolean }>('/me/single-session'),
  setSingleSession: (enabled: boolean) =>
    api<{ enabled: boolean }>('/me/single-session', { method: 'PUT', body: { enabled } }),
  changePassword: (currentPassword: string, newPassword: string) =>
    api<{ accessToken: string }>('/me/password', { method: 'POST', withCookies: true, body: { currentPassword, newPassword } }),
  endSession: (id: string) => api(`/me/sessions/${id}`, { method: 'DELETE' }),
  endOtherSessions: () => api('/me/sessions/revoke-others', { method: 'POST' }),
  totpStatus: () => api<TotpStatusDto>('/me/totp'),
  totpEnroll: (password: string) => api<TotpEnrollmentDto>('/me/totp/enroll', { method: 'POST', body: { password } }),
  totpConfirm: (code: string) =>
    api<{ recoveryCodes: string[] }>('/me/totp/confirm', { method: 'POST', body: { code } }),
  totpDisable: (password: string, code: string) =>
    api('/me/totp/disable', { method: 'POST', withCookies: true, body: { password, code } }),
  totpRecoveryCodes: (password: string, code: string) =>
    api<{ recoveryCodes: string[] }>('/me/totp/recovery-codes', { method: 'POST', body: { password, code } }),
  oidcStatus: () => api<OidcStatusDto>('/auth/oidc/status', { anonymous: true }),
  oidcStart: (rememberMe: boolean) =>
    api<{ authorizationUrl: string }>('/auth/oidc/start', {
      method: 'POST', anonymous: true, withCookies: true, body: { client: 'web', rememberMe },
    }),
  registrationOptions: () => api<RegistrationOptionsDto>('/auth/registration-options', { anonymous: true }),
};
