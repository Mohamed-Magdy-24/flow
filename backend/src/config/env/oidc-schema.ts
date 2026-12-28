import { z } from 'zod';
import { OIDC_DEFAULTS } from '../oidc-config.js';
import { optionalInt } from './env-defaults.js';
export const oidcSchemaFields = {
  /**
   * Single sign-on (OIDC, #58, docs/SSO_OIDC.md). Off by default: it runs
   * only when OIDC_ENABLED=true and issuer, client id, client secret and
   * redirect URI are all set to the values the operator's identity
   * provider issued. The secret is never logged or shown in any status.
   */
  OIDC_ENABLED: z.enum(['true', 'false']).default('false'),
  OIDC_ISSUER: z.string().optional(),
  OIDC_CLIENT_ID: z.string().optional(),
  OIDC_CLIENT_SECRET: z.string().optional(),
  OIDC_REDIRECT_URI: z.string().optional(),
  /** How the client secret is presented to the token endpoint. */
  OIDC_CLIENT_AUTH_METHOD: z.enum(['client_secret_basic', 'client_secret_post']).default('client_secret_basic'),
  OIDC_SCOPES: z.string().optional(),
  /** Sign-in button label; unset uses the translated default. */
  OIDC_LABEL: z.string().optional(),
  /** Comma-separated email domains allowed to link; unset allows any verified email. */
  OIDC_ALLOWED_EMAIL_DOMAINS: z.string().optional(),
  /** How long a started sign-in may take to come back from the provider. */
  OIDC_TRANSACTION_TTL_SECONDS: optionalInt(OIDC_DEFAULTS.transactionTtlSeconds, 60, 3_600),
  /** How long the mobile app may take to claim a finished sign-in. */
  OIDC_CLAIM_TTL_SECONDS: optionalInt(OIDC_DEFAULTS.claimTtlSeconds, 30, 900),
  OIDC_HTTP_TIMEOUT_MS: optionalInt(OIDC_DEFAULTS.httpTimeoutMs, 1_000, 60_000),
  OIDC_CLOCK_TOLERANCE_SECONDS: optionalInt(OIDC_DEFAULTS.clockToleranceSeconds, 0, 600),
};
