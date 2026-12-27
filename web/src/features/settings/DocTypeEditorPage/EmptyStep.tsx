import type { AdminStep } from '../../../shared/api/types';
import '.././DocTypeEditorPage.css';

export const EMPTY_STEP: AdminStep = { roleCode: 'dept_manager', resolver: 'creator_department_manager', actionKind: 'approve', returnTo: 'creator', requiresSignature: false };
