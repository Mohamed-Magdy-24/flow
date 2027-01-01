import { describe, expect, it } from 'vitest';
import { filterUsersAtLocation } from '../../src/application/site-service/users-at-location.js';

/**
 * His section 8: departments, employees and papers are partitioned per location. A person belongs to a
 * location through their own list or through their department; a person in one location never appears
 * under another.
 */
const deptSite = new Map([['d1', 'bnf'], ['d2', 'rnf']]);
const users = [
  { id: 'hana', siteIds: ['bnf'], departmentId: 'd1' },
  { id: 'omar', siteIds: ['rnf'], departmentId: 'd2' },
  { id: 'cfo', siteIds: ['bnf', 'rnf'], departmentId: null },
  { id: 'mona', siteIds: [], departmentId: 'd2' },
  { id: 'nobody', siteIds: [], departmentId: null },
];

describe('the directory follows the location', () => {
  it('lists only the people assigned to that location', () => {
    expect(filterUsersAtLocation(users, 'bnf', deptSite).map((u) => u.id)).toEqual(['hana', 'cfo']);
    expect(filterUsersAtLocation(users, 'rnf', deptSite).map((u) => u.id)).toEqual(['omar', 'cfo', 'mona']);
  });

  it('counts a department membership as being in the department\'s location', () => {
    expect(filterUsersAtLocation(users, 'rnf', deptSite).map((u) => u.id)).toContain('mona');
  });

  it('never shows a person of one location under another, and drops those assigned nowhere', () => {
    expect(filterUsersAtLocation(users, 'rnf', deptSite).map((u) => u.id)).not.toContain('hana');
    expect(filterUsersAtLocation(users, 'bnf', deptSite).map((u) => u.id)).not.toContain('nobody');
  });
});
