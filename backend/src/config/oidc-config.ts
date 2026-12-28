/**
 * Single sign-on (OIDC, suggestion #58) configuration. Off by default: it
 * runs only when the operator sets OIDC_ENABLED=true together with the
 * issuer, client id, client secret and redirect URI their identity
 * provider issued — the same all-or-none, empty-means-unset shape as push
 * and the mailbox poller, so compose passthroughs never half-configure it.
 * The client secret is a secret: it is only ever handed to the provider's
 * token endpoint, never logged, never put in a DTO, and config problems
 * report field names only. Values may be pre-staged while disabled; their
 * shape is still validated so a typo fails at boot, not at first sign-in.
 *
 * The issuer and the redirect URI must be https (plain http only on
 * loopback, for a local test provider). The redirect URI is the exact
 * callback the operator registers at the provider; Flow never derives it
 * from a request, so a forged Host header cannot move it.
 */
export type OidcClientAuthMethod = 'client_secret_basic' | 'client_secret_post';

export interface OidcConfig {
  enabled: boolean;
  /** Issuer, client id, secret and redirect URI all present and well-formed. */
  configured: boolean;
  issuer: string | null;
  clientId: string | null;
  /** Secret. Never log, never serialise. */
  clientSecret: string | null;
  redirectUri: string | null;
  clientAuthMethod: OidcClientAuthMethod;
  scopes: string;
  /** Button label the sign-in screens show; null means the translated default. */
  label: string | null;
  /** When set, only verified emails at these domains may link to an account. */
  allowedEmailDomains: string[];
  transactionTtlSeconds: number;
  claimTtlSeconds: number;
  httpTimeoutMs: number;
  clockToleranceSeconds: number;
  /** Environment field names still missing for a usable provider. */
  missing: string[];
}

export const OIDC_DEFAULTS = {
  scopes: 'openid email profile',
  transactionTtlSeconds: 600,
  claimTtlSeconds: 180,
  httpTimeoutMs: 10_000,
  clockToleranceSeconds: 60,
} as const;

/** The raw environment fields, as the schema hands them over (numbers already coerced). */
export interface OidcEnv {
  OIDC_ENABLED: string;
  OIDC_ISSUER?: string;
  OIDC_CLIENT_ID?: string;
  OIDC_CLIENT_SECRET?: string;
  OIDC_REDIRECT_URI?: string;
  OIDC_CLIENT_AUTH_METHOD: string;
  OIDC_SCOPES?: string;
  OIDC_LABEL?: string;
  OIDC_ALLOWED_EMAIL_DOMAINS?: string;
  OIDC_TRANSACTION_TTL_SECONDS: number;
  OIDC_CLAIM_TTL_SECONDS: number;
  OIDC_HTTP_TIMEOUT_MS: number;
  OIDC_CLOCK_TOLERANCE_SECONDS: number;
}

const set = (v: string | undefined): string | null => {
  const t = v?.trim();
  return t ? t : null;
};

const LOOPBACK = new Set(['localhost', '127.0.0.1', '::1']);

/** https URL with no credentials and no fragment; http only on loopback. */
export function isSecureOidcUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.username || url.password || url.hash) return false;
  if (url.protocol === 'https:') return true;
  return url.protocol === 'http:' && LOOPBACK.has(url.hostname);
}

const DOMAIN = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;
const SCOPE = /^[A-Za-z0-9_.\-:/]+$/;

export function parseAllowedDomains(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((d) => d.trim().toLowerCase().replace(/^@/, ''))
    .filter(Boolean);
}

function shapeIssues(env: OidcEnv): string[] {
  const issues: string[] = [];
  const issuer = set(env.OIDC_ISSUER);
  // A trailing slash would make the discovery issuer comparison fail later;
  // the operator's value must be the issuer exactly as the provider states it.
  if (issuer && (!isSecureOidcUrl(issuer) || issuer.endsWith('/'))) issues.push('OIDC_ISSUER');
  const redirect = set(env.OIDC_REDIRECT_URI);
  if (redirect && !isSecureOidcUrl(redirect)) issues.push('OIDC_REDIRECT_URI');
  const clientId = set(env.OIDC_CLIENT_ID);
  if (clientId && (clientId.length > 512 || /[\u0000-\u001f\u007f]/.test(clientId))) {
    issues.push('OIDC_CLIENT_ID');
  }
  const scopes = set(env.OIDC_SCOPES);
  if (scopes) {
    const parts = scopes.split(/\s+/);
    if (!parts.includes('openid') || parts.some((p) => !SCOPE.test(p))) issues.push('OIDC_SCOPES');
  }
  const label = set(env.OIDC_LABEL);
  if (label && label.length > 64) issues.push('OIDC_LABEL');
  if (parseAllowedDomains(env.OIDC_ALLOWED_EMAIL_DOMAINS).some((d) => !DOMAIN.test(d))) {
    issues.push('OIDC_ALLOWED_EMAIL_DOMAINS');
  }
  if (env.OIDC_CLAIM_TTL_SECONDS > env.OIDC_TRANSACTION_TTL_SECONDS) {
    issues.push('OIDC_CLAIM_TTL_SECONDS');
  }
  return issues;
}

/** Field names that are wrong; empty when SSO is off or fully configured. */
export function oidcConfigIssues(env: OidcEnv): string[] {
  const issues = shapeIssues(env);
  if (env.OIDC_ENABLED !== 'true') return issues;
  const missing = [
    ...(set(env.OIDC_ISSUER) ? [] : ['OIDC_ISSUER']),
    ...(set(env.OIDC_CLIENT_ID) ? [] : ['OIDC_CLIENT_ID']),
    ...(env.OIDC_CLIENT_SECRET ? [] : ['OIDC_CLIENT_SECRET']),
    ...(set(env.OIDC_REDIRECT_URI) ? [] : ['OIDC_REDIRECT_URI']),
  ];
  return [...new Set([...missing, ...issues])];
}

export function buildOidcConfig(env: OidcEnv): OidcConfig {
  const missing = [
    ...(set(env.OIDC_ISSUER) ? [] : ['OIDC_ISSUER']),
    ...(set(env.OIDC_CLIENT_ID) ? [] : ['OIDC_CLIENT_ID']),
    ...(env.OIDC_CLIENT_SECRET ? [] : ['OIDC_CLIENT_SECRET']),
    ...(set(env.OIDC_REDIRECT_URI) ? [] : ['OIDC_REDIRECT_URI']),
  ];
  return {
    enabled: env.OIDC_ENABLED === 'true',
    configured: missing.length === 0,
    issuer: set(env.OIDC_ISSUER),
    clientId: set(env.OIDC_CLIENT_ID),
    clientSecret: env.OIDC_CLIENT_SECRET ? env.OIDC_CLIENT_SECRET : null,
    redirectUri: set(env.OIDC_REDIRECT_URI),
    clientAuthMethod: env.OIDC_CLIENT_AUTH_METHOD === 'client_secret_post'
      ? 'client_secret_post'
      : 'client_secret_basic',
    scopes: set(env.OIDC_SCOPES) ?? OIDC_DEFAULTS.scopes,
    label: set(env.OIDC_LABEL),
    allowedEmailDomains: parseAllowedDomains(env.OIDC_ALLOWED_EMAIL_DOMAINS),
    transactionTtlSeconds: env.OIDC_TRANSACTION_TTL_SECONDS,
    claimTtlSeconds: env.OIDC_CLAIM_TTL_SECONDS,
    httpTimeoutMs: env.OIDC_HTTP_TIMEOUT_MS,
    clockToleranceSeconds: env.OIDC_CLOCK_TOLERANCE_SECONDS,
    missing,
  };
}
