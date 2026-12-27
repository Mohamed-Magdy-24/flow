/** HTTP client limits, retry policy and shared in-flight state. */

export const CSRF_HEADERS = { 'x-requested-with': 'flow' } as const;

export const DEFAULT_TIMEOUT_MS = 20_000;

export const REFRESH_TIMEOUT_MS = 10_000;

export const UPLOAD_TIMEOUT_MS = 120_000;

export const DOWNLOAD_TIMEOUT_MS = 60_000;

export const DEFAULT_RETRIES = 2;

export const DEFAULT_RETRY_DELAY_MS = 300;

export const RETRYABLE_STATUSES = new Set([502, 503, 504]);

export const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export const inFlightWrites = new Map<string, Promise<unknown>>();
