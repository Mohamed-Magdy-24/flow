import { forbidden, invalid } from '../shared/errors.js';
import type { Principal } from '../domain/authorization.js';
import { can } from '../domain/capabilities.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { AccountCore, sniffImage } from './account-core.js';
import { normalizeFullName } from '../domain/identity-text.js';

/** Your own account: profile fields, photo, and the staff directory. */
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

  async setAvatar(p: Principal, data: Buffer): Promise<void> {
    if (data.length === 0 || data.length > this.avatarMaxBytes) throw invalid(`Photo must be ${Math.round(this.avatarMaxBytes / 1048576)} MB or smaller`, { file: 'size' });
    const mime = sniffImage(data);
    if (!mime) throw invalid('Photo must be a PNG, JPEG or WebP image', { file: 'type' });
    await this.pool.query('UPDATE users SET avatar = $2, avatar_mime = $3, avatar_updated_at = now(), updated_at = now() WHERE id = $1', [p.id, data, mime]);
  }

  async removeAvatar(p: Principal): Promise<void> {
    await this.pool.query('UPDATE users SET avatar = NULL, avatar_mime = NULL, avatar_updated_at = NULL WHERE id = $1', [p.id]);
  }

  /** A photo is visible to its owner and to accounts that share a factory with the owner (or see all factories). */
  async avatar(p: Principal, userId: string): Promise<{ data: Buffer; mime: string } | null> {
    const r = await this.pool.query(
      `SELECT u.avatar, u.avatar_mime FROM users u
       WHERE u.id = $1 AND u.avatar IS NOT NULL
         AND ($1 = $2 OR $3::bool OR EXISTS (SELECT 1 FROM user_sites a JOIN user_sites b ON b.site_id = a.site_id WHERE a.user_id = $2 AND b.user_id = u.id))`,
      [userId, p.id, can(p, 'visibility.otherFactories')],
    );
    return r.rows[0] ? { data: r.rows[0].avatar, mime: r.rows[0].avatar_mime } : null;
  }

  /** What other users may see: ID, name, photo flag. Never email or roles. Only people of the caller's own factories (all factories with visibility.otherFactories). */
  async directory(p: Principal): Promise<{ id: string; publicId: string; fullName: string; hasAvatar: boolean }[]> {
    if (!can(p, 'users.viewDirectory')) throw forbidden('The staff directory is disabled for this account');
    const r = await this.pool.query(
      `SELECT u.id, u.public_id, u.full_name, u.avatar IS NOT NULL AS has_avatar FROM users u
       WHERE u.status = 'active'
         AND (u.id = $1 OR $2::bool OR EXISTS (SELECT 1 FROM user_sites a JOIN user_sites b ON b.site_id = a.site_id WHERE a.user_id = $1 AND b.user_id = u.id))
       ORDER BY u.full_name`,
      [p.id, can(p, 'visibility.otherFactories')],
    );
    return r.rows.map((x) => ({ id: x.id, publicId: x.public_id, fullName: x.full_name, hasAvatar: x.has_avatar }));
  }
}
