import '.././DocTypeEditorPage.css';
import { statusCodesFor } from './StatusCodesFor';
import { StatusLabel } from './StatusLabel';

export const defaultStatuses = (stages: number): StatusLabel[] => statusCodesFor(stages).map((code) => ({ code, nameEn: null, nameAr: null }));
