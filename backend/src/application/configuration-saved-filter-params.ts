import type { ConfigSavedFilterParams, ConfigSavedFilterShare } from '../domain/configuration-file.js';
import type { DocumentFilterParams } from '../domain/document-filters.js';
import { realSiteId, type TravelRefs } from './configuration-travel-refs.js';

/**
 * A saved filter's params between the table and the file (#59): the
 * filters that name a person or a factory by id in the table travel by
 * email and factory code, and a name that cannot be read on either side
 * keeps the filter behind whole.
 */
/** Stored params to file params, or null when a named person or factory cannot travel. */
export function paramsOut(
  stored: DocumentFilterParams,
  emailById: Map<string, string>,
  siteById: Map<string, { code: string; is_demo: boolean }>,
): ConfigSavedFilterParams | null {
  const { creatorId, handlerId, siteId, ...rest } = stored;
  const params: ConfigSavedFilterParams = { ...rest };
  if (creatorId) {
    const email = emailById.get(creatorId);
    if (!email) return null;
    params.creatorEmail = email;
  }
  if (handlerId) {
    const email = emailById.get(handlerId);
    if (!email) return null;
    params.handlerEmail = email;
  }
  if (siteId) {
    const site = siteById.get(siteId);
    if (!site || site.is_demo) return null;
    params.siteCode = site.code;
  }
  return params;
}

/** File params back to stored params, or the name that could not be read here. */
export function paramsIn(
  file: ConfigSavedFilterParams,
  refs: TravelRefs,
): { params: DocumentFilterParams } | { missing: string } {
  const { creatorEmail, handlerEmail, siteCode, ...rest } = file;
  const params: DocumentFilterParams = { ...rest };
  if (creatorEmail) {
    const id = refs.userIdByEmail.get(creatorEmail);
    if (!id) return { missing: creatorEmail };
    params.creatorId = id;
  }
  if (handlerEmail) {
    const id = refs.userIdByEmail.get(handlerEmail);
    if (!id) return { missing: handlerEmail };
    params.handlerId = id;
  }
  if (siteCode) {
    const id = realSiteId(refs, siteCode);
    if (!id) return { missing: siteCode };
    params.siteId = id;
  }
  return { params };
}

export function shareSubject(
  share: ConfigSavedFilterShare,
  refs: TravelRefs,
  roles: Set<string>,
): { userId: string | null; role: string | null; siteId: string | null } | null {
  if (share.subjectKind === 'user') {
    const userId = share.email ? refs.userIdByEmail.get(share.email) : undefined;
    return userId ? { userId, role: null, siteId: null } : null;
  }
  if (share.subjectKind === 'role') {
    return share.roleCode && roles.has(share.roleCode)
      ? { userId: null, role: share.roleCode, siteId: null }
      : null;
  }
  const siteId = share.siteCode ? realSiteId(refs, share.siteCode) : null;
  return siteId ? { userId: null, role: null, siteId } : null;
}

export const sortKeys = (value: object): object =>
  Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)));
