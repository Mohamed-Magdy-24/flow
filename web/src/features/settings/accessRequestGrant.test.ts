import { describe, expect, it } from 'vitest';
import type { AccessRequestItem } from '../../shared/api/types';
import {
  AccessRequestStatuses,
  accessGrantPayload,
  accessRequestStatusKey,
  prefillAccessGrant,
} from './accessRequestGrant';

const item = {
  id: 'r1',
  status: AccessRequestStatuses.Pending,
  reason: 'Need factory 2',
  roleCodes: ['dept_manager'],
  typeCodes: ['PCV'],
  siteIds: ['s2'],
  capabilityKeys: ['archive.upload'],
  decisionNote: null,
  granted: null,
  createdAt: '2026-12-05T10:00:00Z',
  decidedAt: null,
  requester: {
    id: 'u1',
    publicId: 'FLOW-0001',
    fullName: 'Hana Employee',
    email: 'hana@flow.test',
    jobTitle: 'Accountant',
    hasAvatar: false,
    roleCodes: ['standard_user'],
    siteIds: ['s1'],
    siteCodes: ['F1'],
    typeCodes: ['CDV'],
    departmentId: null,
    departmentNameEn: null,
    departmentNameAr: null,
  },
} satisfies AccessRequestItem;

describe('prefillAccessGrant', () => {
  it('prefills current roles only and empty capabilities without role rights', () => {
    expect(prefillAccessGrant(item, false)).toEqual({
      roleCodes: ['standard_user'],
      typeCodes: ['CDV', 'PCV'],
      siteIds: ['s1', 's2'],
      capabilityKeys: [],
    });
  });

  it('prefills current plus asked-for grants with role rights', () => {
    expect(prefillAccessGrant(item, true)).toEqual({
      roleCodes: ['standard_user', 'dept_manager'],
      typeCodes: ['CDV', 'PCV'],
      siteIds: ['s1', 's2'],
      capabilityKeys: ['archive.upload'],
    });
  });
});

describe('accessGrantPayload', () => {
  it('always sends every grant key', () => {
    expect(
      accessGrantPayload(
        { roleCodes: ['standard_user'], typeCodes: [], siteIds: [], capabilityKeys: [] },
        ['standard_user'],
        '  ',
      ),
    ).toEqual({
      roleCodes: ['standard_user'],
      typeCodes: [],
      siteIds: [],
      capabilityKeys: [],
    });
  });

  it('never sends empty roles: a cleared selection falls back to current roles', () => {
    expect(
      accessGrantPayload(
        { roleCodes: [], typeCodes: ['PCV'], siteIds: [], capabilityKeys: [] },
        ['standard_user'],
        'ok',
      ),
    ).toEqual({
      roleCodes: ['standard_user'],
      typeCodes: ['PCV'],
      siteIds: [],
      capabilityKeys: [],
      note: 'ok',
    });
  });

  it('refuses to build a payload when there are no roles at all', () => {
    expect(
      accessGrantPayload(
        { roleCodes: [], typeCodes: [], siteIds: [], capabilityKeys: [] },
        [],
        '',
      ),
    ).toBeNull();
  });
});

describe('accessRequestStatusKey', () => {
  it('maps known statuses and leaves unknown ones unmapped', () => {
    expect(accessRequestStatusKey('pending')).toBe('req.pending');
    expect(accessRequestStatusKey('cancelled')).toBe('req.withdrawn');
    expect(accessRequestStatusKey('expired')).toBeNull();
    expect(accessRequestStatusKey('')).toBeNull();
  });
});
