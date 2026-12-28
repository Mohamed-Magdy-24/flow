# Single sign-on (OIDC)

Suggestion #58. Flow can sign people in through an OpenID Connect
identity provider — Microsoft Entra ID (Azure AD), Google Workspace,
Keycloak, Okta, or any provider that offers the authorization-code flow
with PKCE and discovery. It is **off by default**: with nothing
configured, the sign-in screens show no SSO button and the SSO routes
refuse. Turning it on is an operator decision with the operator's own
provider tenant; there is no built-in provider and no shared secret in
the code.

## What SSO does and does not do

- A provider identity signs in **only** when the provider asserts a
  **verified email** that matches an **existing, active** Flow account.
  SSO never creates an account, never grants a role, and never widens
  what the account may do. People are still created and given roles in
  Flow exactly as before.
- The first sign-in links the provider subject (`iss` + `sub`) to that
  account. After that the subject is the identity: if the provider email
  later matches a *different* Flow account, the sign-in is refused and
  audited, so an email change at the provider cannot move a sign-in onto
  somebody else. One provider identity per account per issuer.
- An account with two-step verification (TOTP) still owes its code
  after SSO. The provider's word replaces the password, not the second
  factor.
- Password sign-in keeps working unchanged. SSO is an additional door
  into the same account, with the same sessions, single-session rule,
  and audit trail (`oidc_login`, `oidc_identity_linked`,
  `oidc_login_refused` in the audit log).
- Provider access/refresh tokens are never stored; the ID token is
  verified and discarded.

## Operator setup

1. At the provider, register a **confidential web application** for Flow:
   - Grant: authorization code, with PKCE (S256).
   - Redirect URI, exactly: `https://<your-flow-host>/api/v1/auth/oidc/callback`
     (the same URI serves web and mobile; the mobile app claims its
     finished sign-in from Flow, it needs no deep link and no second
     registration).
   - Scopes: `openid email profile`. The ID token (or userinfo) must
     carry `email` and `email_verified`.
   - Note the issuer URL, client id, and client secret the provider
     issues. For Entra ID the issuer is
     `https://login.microsoftonline.com/<tenant-id>/v2.0` — write it
     exactly, with no trailing slash.
2. Set the environment (see `.env.example`) and restart the API:

   ```
   OIDC_ENABLED=true
   OIDC_ISSUER=https://login.microsoftonline.com/<tenant-id>/v2.0
   OIDC_CLIENT_ID=<client id>
   OIDC_CLIENT_SECRET=<client secret>
   OIDC_REDIRECT_URI=https://<your-flow-host>/api/v1/auth/oidc/callback
   # Optional:
   # OIDC_LABEL=Company sign-in
   # OIDC_ALLOWED_EMAIL_DOMAINS=example.com
   # OIDC_CLIENT_AUTH_METHOD=client_secret_post   (default: client_secret_basic)
   ```

   Enabling with any of the four required values missing, or with a
   non-https issuer/redirect (plain http is accepted only on loopback,
   for a local test provider), stops the API at boot naming the fields —
   it never starts half-configured. The client secret is read from the
   environment only; it is never logged and never shown in the app.
3. Make sure each person's Flow account email is the email the provider
   asserts, and the account is active. Then the sign-in screens (web
   and mobile) show the SSO button.

To turn SSO off again, set `OIDC_ENABLED=false` and restart. Existing
sessions are unaffected; linked identities stay recorded but cannot be
used while it is off.

## How a sign-in runs

Authorization code + PKCE (S256), with a single-use server-side
transaction: `state` and the browser/app binding are stored only as
hashes, the PKCE verifier is sealed with the installation key, and the
callback claims the transaction atomically before exchanging the code,
so a state can never be presented twice. Web additionally requires the
HttpOnly binding cookie set when the sign-in started (login-CSRF
defence); mobile presents its binding secret when claiming the finished
sign-in, and the session is issued at claim time, never stored. The ID
token is verified against the provider's JWKS with an asymmetric
algorithm allow-list (RS/PS/ES/EdDSA — never HS256 or `none`), and
`iss`, `aud`/`azp`, `exp`/`iat`, `nonce`, and `sub` are all checked.
Discovery must name the configured issuer exactly, every provider
endpoint must be https, and provider answers are size-capped, timed
out, and never followed across a redirect.

## Limits, stated plainly

- This is generic OIDC. LDAP bind and SAML are not implemented; Active
  Directory reaches Flow through Entra ID / AD FS OIDC.
- No account provisioning (SCIM), no group-to-role mapping: roles stay
  Flow's own, assigned in Flow.
- Unlinking a provider identity is a database operation today
  (`oidc_identities`); there is no admin screen for it yet.
- Live proof needs the operator's provider: until a real tenant is
  configured and a person signs in through it, this is code-complete
  and test-covered, not live-verified.
