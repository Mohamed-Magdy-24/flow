import { env } from '../../../config/env';
import { tokenStore } from '../../auth/token-store';

export const CSRF_HEADERS = { 'x-requested-with': 'flow' } as const;
