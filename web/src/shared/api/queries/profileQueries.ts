import { api, fetchBlobUrl, uploadFile } from '.././client';
import type { Profile } from '.././types';

export interface MePatch {
  fullName?: string; jobTitle?: string | null; phone?: string | null; locale?: string;
  theme?: 'light' | 'dark' | 'reference'; accent?: 'steel' | 'cobalt' | 'clay';
}
export interface SessionRowDto { id: string; startedAt: string; lastActiveAt: string; current: boolean }
export interface PinStatusDto { enabled: boolean; lockedUntil: string | null }
export interface DirectoryPersonDto { id: string; fullName: string }
export interface MyAuditRowDto { id: string; action: string; entity: string; entityId: string | null; at: string }
export interface OidcStatusDto { enabled: boolean; label: string | null }
/** Sign-up offers one thing now: whether the administrator account still has to be made. */
export interface RegistrationOptionsDto { administratorAvailable: boolean }

/** profileQueries — the signed-in account, its sessions, the sign-in PIN and sign-in reads. */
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
  pinStatus: () => api<PinStatusDto>('/me/pin'),
  setPin: (password: string, pin: string) => api<{ enabled: boolean }>('/me/pin', { method: 'POST', body: { password, pin } }),
  changePin: (currentPin: string, pin: string) =>
    api<{ enabled: boolean }>('/me/pin', { method: 'PUT', body: { currentPin, pin } }),
  oidcStatus: () => api<OidcStatusDto>('/auth/oidc/status', { anonymous: true }),
  oidcStart: (rememberMe: boolean) =>
    api<{ authorizationUrl: string }>('/auth/oidc/start', {
      method: 'POST', anonymous: true, withCookies: true, body: { client: 'web', rememberMe },
    }),
  registrationOptions: () => api<RegistrationOptionsDto>('/auth/registration-options', { anonymous: true }),
};
