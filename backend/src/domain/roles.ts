export const ROLE = {
  STANDARD_USER: 'standard_user',
  DEPT_MANAGER: 'dept_manager',
  FACTORY_MANAGER: 'factory_manager',
  ACCOUNTS_ADMIN: 'accounts_admin',
  ACCOUNTANT: 'accountant',
  ACCOUNTS_SUPERVISOR: 'accounts_supervisor',
  ACCOUNTS_MANAGER: 'accounts_manager',
  FINANCE_MANAGER: 'finance_manager',
  TREASURY_MANAGER: 'treasury_manager',
  TREASURY_OFFICER: 'treasury_officer',
  CFO: 'cfo',
  GM: 'gm',
  PURCHASING_MANAGER: 'purchasing_manager',
  PURCHASING_OFFICER: 'purchasing_officer',
  SYSTEM_ADMIN: 'system_admin',
  ADMINISTRATOR: 'administrator',
} as const;

export type RoleCode = (typeof ROLE)[keyof typeof ROLE];

export const ALL_ROLES: readonly RoleCode[] = Object.values(ROLE);

/** Roles that always have access to every factory (spec 2.3). */
export const ALL_SITE_ROLES: readonly RoleCode[] = [ROLE.CFO, ROLE.GM, ROLE.ADMINISTRATOR];

/** Roles allowed to see every document of the factories they can access (spec 2.3). */
export const SITE_WIDE_VIEW_ROLES: readonly RoleCode[] = [
  ROLE.ACCOUNTS_ADMIN,
  ROLE.ACCOUNTANT,
  ROLE.ACCOUNTS_SUPERVISOR,
  ROLE.ACCOUNTS_MANAGER,
  ROLE.FINANCE_MANAGER,
  ROLE.TREASURY_MANAGER,
  ROLE.TREASURY_OFFICER,
  ROLE.CFO,
  ROLE.GM,
  ROLE.PURCHASING_MANAGER,
  ROLE.PURCHASING_OFFICER,
  ROLE.ADMINISTRATOR,
];

export const ROLE_NAMES: Record<RoleCode, { en: string; ar: string }> = {
  standard_user: { en: 'Standard User', ar: 'مستخدم' },
  dept_manager: { en: 'Department Manager', ar: 'مدير القسم' },
  factory_manager: { en: 'Factory Manager', ar: 'مدير المصنع' },
  accounts_admin: { en: 'Accounts Admin', ar: 'أدمن الحسابات' },
  accountant: { en: 'Accountant', ar: 'محاسب' },
  accounts_supervisor: { en: 'Accounts Supervisor', ar: 'مشرف الحسابات' },
  accounts_manager: { en: 'Accounts Manager', ar: 'مدير الحسابات' },
  finance_manager: { en: 'Finance Manager', ar: 'المدير المالي' },
  treasury_manager: { en: 'Treasury Manager', ar: 'مدير الخزينة' },
  treasury_officer: { en: 'Treasury Officer', ar: 'مسؤول الخزينة' },
  cfo: { en: 'CFO', ar: 'المدير المالي التنفيذي' },
  gm: { en: 'General Manager', ar: 'المدير العام' },
  purchasing_manager: { en: 'Purchasing Manager', ar: 'مدير المشتريات' },
  purchasing_officer: { en: 'Purchasing Officer', ar: 'مسؤول مشتريات' },
  system_admin: { en: 'System Admin', ar: 'مسؤول النظام' },
  administrator: { en: 'Administrator', ar: 'المشرف العام' },
};

/** Roles that can approve at the top of any site's chain: the same set in every check that asks for a top approver. */
export const TOP_APPROVER_ROLES: readonly RoleCode[] = [ROLE.CFO, ROLE.GM];
/** The same list as SQL text. Built only from the role constants above, never from input. */
export const TOP_APPROVER_SQL = TOP_APPROVER_ROLES.map((r) => `'${r}'`).join(', ');
