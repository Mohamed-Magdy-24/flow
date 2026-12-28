import { createLocalJWKSet, jwtVerify, type JSONWebKeySet, type JWTPayload } from 'jose';
import { isSecureOidcUrl, type OidcConfig } from '../../config/oidc-config.js';
import { OidcProviderError, type OidcDiscovery, type OidcFetch, type OidcIdentity } from './oidc-types.js';
import { fetchProviderJson } from './oidc-http.js';

export { OidcProviderError } from './oidc-types.js';
export type { OidcDiscovery, OidcFetch, OidcIdentity } from './oidc-types.js';

/**
 * The provider half of single sign-on (#58): discovery, authorization URL,
 * code exchange, ID-token verification. Provider answers are untrusted
 * until checked: discovery must name the configured issuer exactly, every
 * endpoint must be https (loopback http for a local test provider),
 * responses are size-capped and never followed across a redirect, and the
 * ID token is verified against the provider JWKS with an asymmetric
 * allow-list, so HS256/none can never pass. `jose` was already a dependency.
 */
const ALGORITHMS = ['RS256', 'RS384', 'RS512', 'PS256', 'PS384', 'PS512', 'ES256', 'ES384', 'ES512', 'EdDSA'];
const DISCOVERY_CACHE_MS = 600_000;
const JWKS_CACHE_MS = 600_000;

const fail = (message: string): never => {
  throw new OidcProviderError(message);
};

function endpoint(value: unknown, field: string): string {
  if (typeof value !== 'string' || !isSecureOidcUrl(value)) fail(`discovery ${field} is not a secure URL`);
  return value as string;
}

export class OidcClient {
  private discoveryCache: { at: number; value: OidcDiscovery } | null = null;
  private jwksCache: { at: number; uri: string; keys: ReturnType<typeof createLocalJWKSet> } | null = null;

  constructor(
    private readonly config: OidcConfig,
    private readonly fetchFn: OidcFetch = (url, init) => fetch(url, init),
    private readonly now: () => number = Date.now,
  ) {}

  private fetchJson(url: string, init: RequestInit) {
    return fetchProviderJson(this.config, this.fetchFn, url, init);
  }

  async discovery(): Promise<OidcDiscovery> {
    if (this.discoveryCache && this.now() - this.discoveryCache.at < DISCOVERY_CACHE_MS) {
      return this.discoveryCache.value;
    }
    const issuer = this.config.issuer!;
    const doc = await this.fetchJson(`${issuer}/.well-known/openid-configuration`, {
      headers: { accept: 'application/json' },
    });
    // The document must claim the issuer the operator configured, exactly:
    // a provider (or a hijacked discovery answer) naming another issuer
    // would otherwise move trust to keys Flow never agreed to.
    if (doc.issuer !== issuer) fail('discovery issuer does not match the configured issuer');
    const value: OidcDiscovery = {
      issuer,
      authorizationEndpoint: endpoint(doc.authorization_endpoint, 'authorization_endpoint'),
      tokenEndpoint: endpoint(doc.token_endpoint, 'token_endpoint'),
      jwksUri: endpoint(doc.jwks_uri, 'jwks_uri'),
      userinfoEndpoint: doc.userinfo_endpoint === undefined
        ? null
        : endpoint(doc.userinfo_endpoint, 'userinfo_endpoint'),
    };
    const grantTypes = doc.grant_types_supported;
    if (Array.isArray(grantTypes) && !grantTypes.includes('authorization_code')) {
      fail('provider does not offer the authorization_code grant');
    }
    const methods = doc.code_challenge_methods_supported;
    if (Array.isArray(methods) && !methods.includes('S256')) fail('provider does not offer PKCE S256');
    this.discoveryCache = { at: this.now(), value };
    return value;
  }

  authorizationUrl(discovery: OidcDiscovery, input: { state: string; nonce: string; codeChallenge: string }): string {
    const url = new URL(discovery.authorizationEndpoint);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('client_id', this.config.clientId!);
    url.searchParams.set('redirect_uri', this.config.redirectUri!);
    url.searchParams.set('scope', this.config.scopes);
    url.searchParams.set('state', input.state);
    url.searchParams.set('nonce', input.nonce);
    url.searchParams.set('code_challenge', input.codeChallenge);
    url.searchParams.set('code_challenge_method', 'S256');
    return url.toString();
  }

  private async jwks(uri: string, force: boolean) {
    if (!force && this.jwksCache && this.jwksCache.uri === uri
      && this.now() - this.jwksCache.at < JWKS_CACHE_MS) {
      return this.jwksCache.keys;
    }
    const doc = await this.fetchJson(uri, { headers: { accept: 'application/json' } });
    if (!Array.isArray(doc.keys) || doc.keys.length === 0 || doc.keys.length > 64) {
      fail('provider JWKS is empty or implausible');
    }
    const keys = createLocalJWKSet(doc as unknown as JSONWebKeySet);
    this.jwksCache = { at: this.now(), uri, keys };
    return keys;
  }

  private async verifyIdToken(
    discovery: OidcDiscovery,
    idToken: string,
    nonce: string,
  ): Promise<JWTPayload> {
    const options = {
      issuer: discovery.issuer,
      audience: this.config.clientId!,
      algorithms: ALGORITHMS,
      clockTolerance: this.config.clockToleranceSeconds,
      requiredClaims: ['sub', 'exp', 'iat', 'nonce'],
    };
    let payload: JWTPayload;
    try {
      ({ payload } = await jwtVerify(idToken, await this.jwks(discovery.jwksUri, false), options));
    } catch {
      // One forced JWKS refresh: a provider that just rotated keys must not
      // lock everyone out until the cache ages, and a still-failing token
      // is refused either way.
      try {
        ({ payload } = await jwtVerify(idToken, await this.jwks(discovery.jwksUri, true), options));
      } catch {
        return fail('ID token verification failed');
      }
    }
    if (payload.nonce !== nonce) fail('ID token nonce does not match this sign-in');
    if (typeof payload.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 512) {
      fail('ID token subject is missing');
    }
    // With several audiences the authorized party must be this client.
    const aud = payload.aud;
    if (Array.isArray(aud) && aud.length > 1 && payload.azp !== this.config.clientId) {
      fail('ID token authorized party is not this client');
    }
    if (payload.azp !== undefined && payload.azp !== this.config.clientId) {
      fail('ID token authorized party is not this client');
    }
    return payload;
  }

  /** Exchanges the code and returns the verified identity. Provider tokens are never stored. */
  async exchange(input: { code: string; codeVerifier: string; nonce: string }): Promise<OidcIdentity> {
    const discovery = await this.discovery();
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code: input.code,
      redirect_uri: this.config.redirectUri!,
      code_verifier: input.codeVerifier,
    });
    const headers = new Headers({
      'content-type': 'application/x-www-form-urlencoded',
      accept: 'application/json',
    });
    if (this.config.clientAuthMethod === 'client_secret_post') {
      body.set('client_id', this.config.clientId!);
      body.set('client_secret', this.config.clientSecret!);
    } else {
      const basic = Buffer.from(
        `${encodeURIComponent(this.config.clientId!)}:${encodeURIComponent(this.config.clientSecret!)}`,
      ).toString('base64');
      headers.set('authorization', `Basic ${basic}`);
    }
    const tokens = await this.fetchJson(discovery.tokenEndpoint, { method: 'POST', headers, body });
    const idToken = tokens.id_token;
    if (typeof idToken !== 'string' || idToken.length > 16_384) {
      fail('provider returned no ID token');
    }
    if (tokens.token_type !== undefined
      && (typeof tokens.token_type !== 'string' || tokens.token_type.toLowerCase() !== 'bearer')) {
      fail('provider returned an unexpected token type');
    }
    const payload = await this.verifyIdToken(discovery, idToken as string, input.nonce);
    let email = typeof payload.email === 'string' ? payload.email : null;
    let emailVerified = payload.email_verified === true;
    if ((!email || !emailVerified) && discovery.userinfoEndpoint
      && typeof tokens.access_token === 'string') {
      const info = await this.fetchJson(discovery.userinfoEndpoint, {
        headers: { authorization: `Bearer ${tokens.access_token}`, accept: 'application/json' },
      });
      // Userinfo only counts for the same subject the ID token proved.
      if (info.sub === payload.sub) {
        if (!email && typeof info.email === 'string') email = info.email;
        if (info.email_verified === true && info.email === email) emailVerified = true;
      }
    }
    return { subject: payload.sub as string, email, emailVerified };
  }
}
