import type { Db } from '../db/pool.js';
import type { OidcClientKind, OidcFinishedStatus, OidcStatus } from '../../application/oidc/oidc-types.js';

/**
 * SSO storage (migration 133). The transaction hash/sealed columns are
 * outside flow_app's SELECT reach: inserts are write-only and every read
 * or state transition goes through the SECURITY DEFINER accessors, which
 * answer only under the system context the sign-in routes run as.
 */
export interface OidcTransactionRow {
  clientKind: OidcClientKind;
  nonce: string;
  codeVerifierSealed: string;
  rememberMe: boolean;
  bindingHash: string;
}

export interface OidcClaimRow {
  status: OidcStatus;
  userId: string | null;
  outcome: 'session' | 'two_factor' | null;
  rememberMe: boolean;
}

export class OidcRepository {
  async createTransaction(db: Db, row: {
    stateHash: string;
    bindingHash: string;
    clientKind: OidcClientKind;
    nonce: string;
    codeVerifierSealed: string;
    rememberMe: boolean;
    expiresAt: Date;
  }): Promise<void> {
    await db.query(
      `INSERT INTO oidc_login_transactions
         (state_hash, binding_hash, client_kind, nonce, code_verifier_sealed, remember_me, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [row.stateHash, row.bindingHash, row.clientKind, row.nonce,
        row.codeVerifierSealed, row.rememberMe, row.expiresAt],
    );
  }

  /** Claims the one callback this state may have; null when spent, expired or unknown. */
  async claimTransaction(db: Db, stateHash: string): Promise<OidcTransactionRow | null> {
    const r = await db.query(
      'SELECT client_kind, nonce, code_verifier_sealed, remember_me, binding_hash FROM flow_oidc_transaction_claim($1)',
      [stateHash],
    );
    const row = r.rows[0];
    return row
      ? {
          clientKind: row.client_kind,
          nonce: row.nonce,
          codeVerifierSealed: row.code_verifier_sealed,
          rememberMe: row.remember_me,
          bindingHash: row.binding_hash,
        }
      : null;
  }

  async finishTransaction(db: Db, stateHash: string, finish: {
    status: OidcFinishedStatus;
    userId: string | null;
    outcome: 'session' | 'two_factor' | null;
    expiresAt: Date;
  }): Promise<boolean> {
    const r = await db.query<{ ok: boolean }>(
      'SELECT flow_oidc_transaction_finish($1, $2, $3, $4, $5) AS ok',
      [stateHash, finish.status, finish.userId, finish.outcome, finish.expiresAt],
    );
    return r.rows[0]?.ok === true;
  }

  async deleteTransaction(db: Db, stateHash: string): Promise<void> {
    await db.query('SELECT flow_oidc_transaction_delete($1)', [stateHash]);
  }

  async takeClaim(db: Db, bindingHash: string): Promise<OidcClaimRow | null> {
    const r = await db.query(
      'SELECT status, user_id, outcome, remember_me FROM flow_oidc_claim_take($1)',
      [bindingHash],
    );
    const row = r.rows[0];
    return row
      ? { status: row.status, userId: row.user_id, outcome: row.outcome, rememberMe: row.remember_me }
      : null;
  }

  async purgeExpired(db: Db): Promise<void> {
    await db.query('SELECT flow_oidc_purge_expired()');
  }

  async identityUserId(db: Db, issuer: string, subject: string): Promise<string | null> {
    const r = await db.query<{ user_id: string }>(
      'SELECT user_id FROM oidc_identities WHERE issuer = $1 AND subject = $2',
      [issuer, subject],
    );
    return r.rows[0]?.user_id ?? null;
  }

  async identityForUser(db: Db, issuer: string, userId: string): Promise<string | null> {
    const r = await db.query<{ subject: string }>(
      'SELECT subject FROM oidc_identities WHERE issuer = $1 AND user_id = $2',
      [issuer, userId],
    );
    return r.rows[0]?.subject ?? null;
  }

  /** Links subject to account; false when a concurrent first sign-in linked it first. */
  async linkIdentity(db: Db, link: {
    issuer: string;
    subject: string;
    userId: string;
    email: string;
  }): Promise<boolean> {
    const r = await db.query(
      `INSERT INTO oidc_identities (issuer, subject, user_id, email_at_link, last_login_at)
       VALUES ($1, $2, $3, $4, now())
       ON CONFLICT DO NOTHING`,
      [link.issuer, link.subject, link.userId, link.email],
    );
    return (r.rowCount ?? 0) > 0;
  }

  async touchIdentity(db: Db, issuer: string, subject: string): Promise<void> {
    await db.query(
      'UPDATE oidc_identities SET last_login_at = now() WHERE issuer = $1 AND subject = $2',
      [issuer, subject],
    );
  }
}
