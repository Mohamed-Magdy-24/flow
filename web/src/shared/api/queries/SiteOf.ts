import { ALL_SITES } from '../../auth/AuthContext';

export const siteOf = (activeSite: string) => (activeSite === ALL_SITES ? null : activeSite);
