/**
 * Canvas templates (#1): named starting points for a cycle, applied through
 * the same autobuild endpoint as the manual role picker, so a template is
 * only a reviewed role order (plus an optional over-threshold approver)
 * landing on the board unsaved. A template is offered only when every role
 * it names exists in this installation's catalogue; custom role sets simply
 * see fewer templates, never a broken one.
 */
export interface CycleTemplate {
  id: string;
  nameEn: string;
  nameAr: string;
  roles: string[];
  threshold: string;
  thresholdRole: string;
}

export const CYCLE_TEMPLATES: CycleTemplate[] = [
  {
    id: 'simple',
    nameEn: 'Simple approval',
    nameAr: 'اعتماد بسيط',
    roles: ['dept_manager', 'finance_manager'],
    threshold: '',
    thresholdRole: '',
  },
  {
    id: 'payment',
    nameEn: 'Payment voucher',
    nameAr: 'سند صرف',
    roles: ['accountant', 'accounts_supervisor', 'finance_manager'],
    threshold: '50000',
    thresholdRole: 'cfo',
  },
  {
    id: 'purchase',
    nameEn: 'Purchase request',
    nameAr: 'طلب شراء',
    roles: ['purchasing_officer', 'purchasing_manager', 'finance_manager'],
    threshold: '100000',
    thresholdRole: 'gm',
  },
  {
    id: 'executive',
    nameEn: 'Executive sign-off',
    nameAr: 'اعتماد تنفيذي',
    roles: ['finance_manager', 'cfo', 'gm'],
    threshold: '',
    thresholdRole: '',
  },
];

/** Templates whose every named role (stages and threshold approver) exists here. */
export function availableCycleTemplates(roles: readonly string[]): CycleTemplate[] {
  const known = new Set(roles);
  return CYCLE_TEMPLATES.filter(
    (template) =>
      template.roles.every((role) => known.has(role)) &&
      (template.thresholdRole === '' || known.has(template.thresholdRole)),
  );
}
