import { forbiddenBecause, invalid } from '../shared/errors.js';
import { resolveScopeSiteIds, siteScope, type Principal } from '../domain/authorization.js';
import { can } from '../domain/capabilities.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { AccountCore, sniffImage } from './account-core.js';
import { normalizeFullName } from '../domain/identity-text.js';
import type { GuideState } from './guide-state.js';

/** Your own account: profile fields, onboarding state, photo, and the staff directory. */
export class AccountProfileService extends AccountCore {
  async updateProfile(
    p: Principal,
    input: { fullName?: string | undefined; locale?: 'en' | 'ar' | undefined; theme?: 'light' | 'dark' | 'reference' | undefined; accent?: 'steel' | 'cobalt' | 'clay' | undefined; jobTitle?: string | null | undefined; phone?: string | null | undefined },
  ): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      const sets: string[] = [];
      const vals: unknown[] = [p.id];
      const add = (col: string, v: unknown) => {
        vals.push(v);
        sets.push(`${col} = $${vals.length}`);
      };
      if (input.fullName !== undefined) add('full_name', normalizeFullName(input.fullName));
      if (input.locale !== undefined) add('locale', input.locale);
      if (input.theme !== undefined) add('theme', input.theme);
      if (input.accent !== undefined) add('accent', input.accent);
      if (input.jobTitle !== undefined) add('job_title', input.jobTitle?.trim() || null);
      if (input.phone !== undefined) add('phone', input.phone?.trim() || null);
      if (!sets.length) return;
      await tx.query(`UPDATE users SET ${sets.join(', ')}, updated_at = now() WHERE id = $1`, vals);
      await this.audit.append(tx, { actorId: p.id, entity: 'user', entityId: p.id, action: 'update_profile', before: null, after: { fields: Object.keys(input) } });
    });
  }

  /**
   * Marks the signed-in account's own first-run onboarding finished or not.
   * There is no target account to name: the row is always the caller's, so
   * nobody can set another person's state. Completing twice keeps the first
   * stamp (it records when onboarding was finished, not last clicked), and
   * repeating the current state writes nothing and audits nothing.
   */
  async setOnboarding(p: Principal, completed: boolean): Promise<{ onboardingCompletedAt: string | null }> {
    return withTransaction(this.pool, async (tx) => {
      const current = await tx.query<{ onboarding_completed_at: Date | null }>(
        'SELECT onboarding_completed_at FROM users WHERE id = $1 FOR UPDATE',
        [p.id],
      );
      const before = current.rows[0]?.onboarding_completed_at ?? null;
      if (completed === (before !== null)) {
        return { onboardingCompletedAt: before?.toISOString() ?? null };
      }
      const updated = await tx.query<{ onboarding_completed_at: Date | null }>(
        `UPDATE users
         SET onboarding_completed_at = CASE WHEN $2 THEN now() ELSE NULL END, updated_at = now()
         WHERE id = $1
         RETURNING onboarding_completed_at`,
        [p.id, completed],
      );
      const after = updated.rows[0]?.onboarding_completed_at ?? null;
      // Reuses the profile-update audit action: it is the account changing
      // its own profile state, and its label already exists in both languages.
      await this.audit.append(tx, {
        actorId: p.id, entity: 'user', entityId: p.id, action: 'update_profile',
        before: { onboardingCompletedAt: before?.toISOString() ?? null },
        after: { fields: ['onboardingCompletedAt'], onboardingCompletedAt: after?.toISOString() ?? null },
      });
      return { onboardingCompletedAt: after?.toISOString() ?? null };
    });
  }

  /** The signed-in account's own role-guide state. Nobody else's is reachable from here. */
  async guideState(p: Principal): Promise<GuideState> {
    const r = await this.pool.query<{ pending_guide_roles: string[]; guide_seen_roles: string[] }>(
      'SELECT pending_guide_roles, guide_seen_roles FROM users WHERE id = $1',
      [p.id],
    );
    return { pendingGuideRoles: r.rows[0]?.pending_guide_roles ?? [], guideSeenRoles: r.rows[0]?.guide_seen_roles ?? [] };
  }

  /**
   * Acknowledges role guides for the signed-in account only: each named code
   * that is actually pending moves to seen. Naming a code that is not
   * pending (already seen, never held, or someone else's) changes nothing,
   * so the answer never reveals another account's state. Idempotent.
   */
  async ackGuides(p: Principal, roleCodes: readonly string[]): Promise<GuideState> {
    const acked = [...new Set(roleCodes)];
    return withTransaction(this.pool, async (tx) => {
      const current = await tx.query<{ pending_guide_roles: string[]; guide_seen_roles: string[] }>(
        'SELECT pending_guide_roles, guide_seen_roles FROM users WHERE id = $1 FOR UPDATE',
        [p.id],
      );
      const pending = current.rows[0]?.pending_guide_roles ?? [];
      const seen = current.rows[0]?.guide_seen_roles ?? [];
      const moved = pending.filter((r) => acked.includes(r));
      if (moved.length === 0) return { pendingGuideRoles: pending, guideSeenRoles: seen };
      const nextPending = pending.filter((r) => !acked.includes(r));
      const nextSeen = [...new Set([...seen, ...moved])].sort();
      await tx.query(
        'UPDATE users SET pending_guide_roles = $2, guide_seen_roles = $3, updated_at = now() WHERE id = $1',
        [p.id, nextPending, nextSeen],
      );
      await this.audit.append(tx, {
        actorId: p.id, entity: 'user', entityId: p.id, action: 'update_profile',
        before: { pendingGuideRoles: pending },
        after: { fields: ['guideSeenRoles'], pendingGuideRoles: nextPending, guideSeenRoles: nextSeen },
      });
      return { pendingGuideRoles: nextPending, guideSeenRoles: nextSeen };
    });
  }

  async setAvatar(p: Principal, data: Buffer): Promise<void> {
    if (data.length === 0 || data.length > this.avatarMaxBytes) throw invalid(`Photo must be ${Math.round(this.avatarMaxBytes / 1048576)} MB or smaller`, { file: 'size' });
    const mime = sniffImage(data);
    if (!mime) throw invalid('Photo must be a PNG, JPEG or WebP image', { file: 'type' });
    await this.pool.query('UPDATE users SET avatar = $2, avatar_mime = $3, avatar_updated_at = now(), updated_at = now() WHERE id = $1', [p.id, data, mime]);
  }

  async removeAvatar(p: Principal): Promise<void> {
    await this.pool.query('UPDATE users SET avatar = NULL, avatar_mime = NULL, avatar_updated_at = NULL WHERE id = $1', [p.id]);
  }

  /** A photo is visible to its owner and to accounts that share a location with the owner (or see all locations). */
  async avatar(p: Principal, userId: string): Promise<{ data: Buffer; mime: string } | null> {
    const resolved = await resolveScopeSiteIds(this.pool, siteScope(p));
    const r = await this.pool.query(
      `SELECT u.avatar, u.avatar_mime FROM users u
       WHERE u.id = $1 AND u.avatar IS NOT NULL
         AND ($1 = $2 OR $3::bool OR EXISTS (SELECT 1 FROM user_sites b WHERE b.user_id = u.id AND b.site_id = ANY($4::uuid[])))`,
      [userId, p.id, resolved === null, resolved ?? []],
    );
    return r.rows[0] ? { data: r.rows[0].avatar, mime: r.rows[0].avatar_mime } : null;
  }

  /** What other users may see: ID, name, photo flag. Never email or roles. Only people of the caller's own locations (all locations with visibility.otherFactories). */
  async directory(p: Principal): Promise<{ id: string; publicId: string; fullName: string; hasAvatar: boolean }[]> {
    if (!can(p, 'users.viewDirectory')) throw forbiddenBecause('cannot_view_directory', 'The staff directory is disabled for this account');
    const resolved = await resolveScopeSiteIds(this.pool, siteScope(p));
    const r = await this.pool.query(
      `SELECT u.id, u.public_id, u.full_name, u.avatar IS NOT NULL AS has_avatar FROM users u
       WHERE u.status = 'active'
         AND (u.id = $1 OR $2::bool OR EXISTS (SELECT 1 FROM user_sites b WHERE b.user_id = u.id AND b.site_id = ANY($3::uuid[])))
       ORDER BY u.full_name`,
      [p.id, resolved === null, resolved ?? []],
    );
    return r.rows.map((x) => ({ id: x.id, publicId: x.public_id, fullName: x.full_name, hasAvatar: x.has_avatar }));
  }
}
