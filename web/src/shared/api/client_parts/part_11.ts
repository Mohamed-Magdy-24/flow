import { env } from '../../../config/env';
import { tokenStore } from '../../auth/token-store';

export const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
