import { env } from '../../../config/env';
import { tokenStore } from '../../auth/token-store';

export const RETRYABLE_STATUSES = new Set([502, 503, 504]);
