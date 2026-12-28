/** Shared Web Push state, locale and error types. */

export type WebPushState = 'unsupported' | 'insecure' | 'not-configured' | 'denied' | 'off' | 'on';

export type PushLocale = 'ar' | 'en';

export class WebPushError extends Error {
  constructor(readonly code: 'unsupported' | 'insecure' | 'not-configured' | 'denied' | 'dismissed' | 'invalid-subscription') {
    super(code);
  }
}
