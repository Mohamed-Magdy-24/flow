import '.././DocTypeEditorPage.css';
import { LIFECYCLE_CODES } from './LifecycleCodes';
import { statusCodesFor } from './StatusCodesFor';
import { StatusLabel } from './StatusLabel';

export const reconcileStatuses = (current: StatusLabel[], stages: number): StatusLabel[] => {
  if (current.length === stages + 1 + LIFECYCLE_CODES.length) return current;
  const byCode = new Map(current.map((s) => [s.code, s]));
  return statusCodesFor(stages).map((code) => byCode.get(code) ?? { code, nameEn: null, nameAr: null });
};
