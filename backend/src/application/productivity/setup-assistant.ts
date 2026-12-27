/** Setup assistant: what a fresh installation still needs, derived from real counts. */
export interface SetupCounts {
  sites: number;
  departments: number;
  users: number;
  documentTypes: number;
  workflowsWithSteps: number;
  papers: number;
  integrations: number;
}

export interface SetupStep {
  key: string;
  titleEn: string;
  titleAr: string;
  /** Where in the app the step is finished. */
  path: string;
  done: boolean;
  required: boolean;
  count: number;
}

export interface SetupState {
  steps: SetupStep[];
  percentComplete: number;
  ready: boolean;
  nextStepKey: string | null;
}

export function evaluateSetup(counts: SetupCounts): SetupState {
  const steps: SetupStep[] = [
    { key: 'site', titleEn: 'Add a location', titleAr: 'أضف موقعًا', path: '/settings/locations', done: counts.sites > 0, required: true, count: counts.sites },
    { key: 'department', titleEn: 'Add departments', titleAr: 'أضف الإدارات', path: '/settings/locations', done: counts.departments > 0, required: true, count: counts.departments },
    { key: 'users', titleEn: 'Invite people and give roles', titleAr: 'ادعُ الأشخاص وحدد الأدوار', path: '/settings/users', done: counts.users > 1, required: true, count: counts.users },
    { key: 'paper_type', titleEn: 'Create a paper type', titleAr: 'أنشئ نوع ورقة', path: '/settings', done: counts.documentTypes > 0, required: true, count: counts.documentTypes },
    { key: 'workflow', titleEn: 'Build its approval cycle', titleAr: 'ابنِ دورة الاعتماد', path: '/settings', done: counts.workflowsWithSteps > 0, required: true, count: counts.workflowsWithSteps },
    { key: 'first_paper', titleEn: 'Raise the first paper', titleAr: 'أنشئ أول ورقة', path: '/documents/new', done: counts.papers > 0, required: false, count: counts.papers },
    { key: 'integration', titleEn: 'Connect Navision / ETA (optional)', titleAr: 'اربط Navision / ETA (اختياري)', path: '/settings', done: counts.integrations > 0, required: false, count: counts.integrations },
  ];
  const required = steps.filter((s) => s.required);
  const doneRequired = required.filter((s) => s.done).length;
  return {
    steps,
    percentComplete: required.length ? Math.round((doneRequired / required.length) * 100) : 100,
    ready: doneRequired === required.length,
    nextStepKey: steps.find((s) => !s.done)?.key ?? null,
  };
}
