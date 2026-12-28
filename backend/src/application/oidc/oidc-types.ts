/** Shared shapes for the OIDC provider client and sign-in service (#58). */
export interface OidcDiscovery {
  issuer: string;
  authorizationEndpoint: string;
  tokenEndpoint: string;
  jwksUri: string;
  userinfoEndpoint: string | null;
}

export interface OidcIdentity {
  subject: string;
  email: string | null;
  emailVerified: boolean;
}

export type OidcFetch = (url: string, init: RequestInit) => Promise<Response>;

/** Any provider-side failure: unreachable, malformed, or unverifiable. Fail closed. */
export class OidcProviderError extends Error {}

export type OidcClientKind = 'web' | 'mobile';

export interface OidcStart {
  authorizationUrl: string;
  /** Web: set as an HttpOnly cookie. Mobile: held by the app to claim with. */
  bindingSecret: string;
  expiresIn: number;
}

export type OidcCallbackResult =
  | { clientKind: 'web'; outcome: import('../auth-service/password-and-recovery.js').LoginOutcome; rememberMe: boolean }
  | { clientKind: 'mobile' }
  | { clientKind: 'web' | 'mobile'; failed: true };

/**
 * The states one in-flight SSO sign-in moves through, as values (the
 * domain status pattern): services, repository rows and routes name the
 * state through these, never a bare string, so a renamed state is one
 * edit and a mistyped one cannot compile. The stored values are the
 * migration 133 check constraint's.
 */
export const OidcStatus = {
  Pending: 'pending',
  Exchanging: 'exchanging',
  Ready: 'ready',
  Failed: 'failed',
} as const;
export type OidcStatus = (typeof OidcStatus)[keyof typeof OidcStatus];

/** The states a finished mobile sign-in is parked in for the app to claim. */
export type OidcFinishedStatus = Extract<
  OidcStatus,
  typeof OidcStatus.Ready | typeof OidcStatus.Failed
>;

export type OidcClaimResult =
  | { status: typeof OidcStatus.Pending }
  | { status: typeof OidcStatus.Failed }
  | { status: typeof OidcStatus.Ready; outcome: import('../auth-service/password-and-recovery.js').LoginOutcome; rememberMe: boolean };
