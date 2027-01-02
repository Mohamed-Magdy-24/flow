/** Access-rule vocabulary: roles, subjects, facts and operators. */

export const ROLE_CODES = [
  'standard_user', 'dept_manager', 'factory_manager', 'accounts_admin', 'accountant', 'accounts_supervisor',
  'accounts_manager', 'finance_manager', 'treasury_manager', 'treasury_officer', 'cfo', 'gm',
  'purchasing_manager', 'purchasing_officer', 'system_admin', 'administrator',
];

export const SUBJECT_KINDS = ['person', 'role', 'department', 'factory', 'everyone'] as const;

export const FACTS = ['paper.amount', 'paper.type', 'paper.department', 'paper.factory', 'paper.status', 'paper.creator', 'paper.step', 'person.role', 'person.department', 'person.factory', 'now'] as const;

export const OPS = ['eq', 'neq', 'lt', 'lte', 'gt', 'gte', 'in', 'notIn', 'isNull', 'notNull'] as const;

export const NO_VALUE_OPS = new Set(['isNull', 'notNull']);

export const LIST_OPS = new Set(['in', 'notIn']);

export const RESOURCE_KINDS = ['global', 'factory', 'ownFactories', 'department', 'ownDepartment', 'documentType', 'step', 'paper', 'field', 'route'] as const;
