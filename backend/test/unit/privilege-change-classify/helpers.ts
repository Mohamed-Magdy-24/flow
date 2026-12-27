import type { RuleSnapshot } from '../../../src/domain/privilege-change/classify.js';

export const maker = { makerId: 'maker', makerRoles: ['cfo'], makerSiteIds: ['site-1'], makerDepartmentId: 'dept-1' };

export const rule = (over: Partial<RuleSnapshot> = {}): RuleSnapshot => ({
  subject: { kind: 'person', userId: 'employee', roleCode: null, siteId: null, departmentId: null },
  action: 'reports.dashboards',
  resource: { kind: 'global', siteId: null, departmentId: null, documentTypeId: null, stepId: null, paperId: null, name: null, counterpartSiteId: null },
  condition: null,
  effect: 'allow',
  hardDeny: false,
  priority: 0,
  expiresAt: null,
  note: null,
  ...over,
});
