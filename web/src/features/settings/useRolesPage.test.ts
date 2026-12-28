import { describe, expect, it } from 'vitest';
import { EMPTY_ROLE, roleSaveRequest } from './useRolesPage';
import type { RoleRecord } from '../../shared/api/types';

const form = { ...EMPTY_ROLE, code: '  Reviewer ', nameEn: 'Reviewer', nameAr: 'مراجع', active: false };

describe('role save request', () => {
  it('create sends the trimmed lower-case code and no active (strict route schema)', () => {
    const request = roleSaveRequest('new', form);
    expect(request.path).toBe('/roles');
    expect(request.method).toBe('POST');
    expect(request.body.code).toBe('reviewer');
    expect(request.body).not.toHaveProperty('active');
    expect(request.body.nameEn).toBe('Reviewer');
    expect(request.body.capabilities).toEqual([]);
  });

  it('update sends active and no code', () => {
    const request = roleSaveRequest({ code: 'reviewer' } as RoleRecord, { ...form, code: 'reviewer' });
    expect(request.path).toBe('/roles/reviewer');
    expect(request.method).toBe('PUT');
    expect(request.body.active).toBe(false);
    expect(request.body).not.toHaveProperty('code');
  });
});
