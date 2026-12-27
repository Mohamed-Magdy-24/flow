import '.././CyclesPage.css';

export const resolverFor = (role: string): string =>
  role === 'dept_manager' ? 'creator_department_manager' : role === 'factory_manager' ? 'creator_factory_manager' : 'fixed_role';
