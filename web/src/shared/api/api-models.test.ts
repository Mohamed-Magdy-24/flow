import { describe, expect, it } from 'vitest';
import { DocumentStatus } from './types';
import type {
  DocumentListItem,
  Paged,
  Profile,
  RoleRecord,
  Site,
} from './types';

describe('API model JSON round trips', () => {
  it('preserves profile and site API shapes', () => {
    const profile: Profile = {
      id: 'user-1',
      email: 'person@example.com',
      fullName: 'Person',
      publicId: 'P-1',
      hasAvatar: false,
      jobTitle: null,
      phone: null,
      typeCodes: ['LETTER'],
      locale: 'en',
      theme: 'light',
      accent: 'steel',
      roles: ['standard_user'],
      sites: [{
        id: 'site-1',
        code: 'Cairo',
        nameEn: 'Cairo',
        nameAr: 'القاهرة',
        isDefault: true,
      }],
    };
    expect(JSON.parse(JSON.stringify(profile))).toEqual(profile);
  });

  it('preserves role and document list API shapes', () => {
    const role: RoleRecord = {
      id: 'role-1',
      code: 'reader',
      nameEn: 'Reader',
      nameAr: 'قارئ',
      isSystem: true,
      allSites: false,
      siteWideView: false,
      topApprover: false,
      adminGrantOnly: false,
      signupOffered: false,
      claimScope: 'none',
      active: true,
      isDefault: true,
      sortOrder: 1,
      capabilities: [],
      holderCount: 3,
    };
    const site: Site = {
      id: 'site-1',
      code: 'Cairo',
      nameEn: 'Cairo',
      nameAr: 'القاهرة',
      address: null,
      active: true,
    };
    const document: DocumentListItem = {
      id: 'document-1',
      number: 'DOC-1',
      typeCode: 'LETTER',
      summary: 'A document',
      amount: null,
      currency: null,
      status: DocumentStatus.Draft,
      currentStep: null,
      stepRole: null,
      stepTotal: null,
      stepSlaHours: null,
      stepAssignedAt: null,
      deadlineDueAt: null,
      version: 1,
      updatedAt: '2026-01-01T00:00:00Z',
      siteCode: 'Cairo',
      creatorName: 'Person',
    };
    const page: Paged<DocumentListItem> = {
      items: [document],
      total: 1,
      page: 1,
      pageSize: 20,
    };
    expect(JSON.parse(JSON.stringify({ role, site, page }))).toEqual({ role, site, page });
  });
});
