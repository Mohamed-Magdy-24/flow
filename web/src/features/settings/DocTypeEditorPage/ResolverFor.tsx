import type { AdminStep } from '../../../shared/api/types';
import '.././DocTypeEditorPage.css';

export const resolverFor = (role: string): AdminStep['resolver'] =>
  role === 'dept_manager' ? 'creator_department_manager' : role === 'factory_manager' ? 'creator_factory_manager' : 'fixed_role';
