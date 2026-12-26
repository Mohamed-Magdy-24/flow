import { env } from '../../../config/env';
import { tokenStore } from '../../auth/token-store';

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
