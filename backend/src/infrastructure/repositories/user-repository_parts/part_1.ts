import type { Db } from '../../db/pool.js';
import { RuleRepository } from '../rule-repository.js';
import type { RoleCode } from '../../../domain/roles.js';
import { UserRepository } from './part_0.js';

const __proto_UserRepository_loadProfile: UserRepository['loadProfile'] = async function(this: UserRepository, db: Db, userId: string) {
    const u = await db.query('SELECT id, email, full_name, locale, theme, accent, onboarding_completed_at, pending_guide_roles, guide_seen_roles, public_id, job_title, phone, department_id, avatar IS NOT NULL AS has_avatar FROM users WHERE id = $1', [userId]);
    const row = u.rows[0];
    if (!row) return null;
    const roles = await db.query(
      'SELECT r.code FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 AND r.active ORDER BY r.code',
      [userId],
    );
    const sites = await db.query(
      `SELECT s.id, s.code, s.name_en, s.name_ar, us.is_default
       FROM sites s
       JOIN user_sites us ON us.site_id = s.id AND us.user_id = $1
       WHERE s.active ORDER BY s.code`,
      [userId],
    );
    const grants = await db.query('SELECT t.code FROM user_type_grants g JOIN document_types t ON t.id = g.doc_type_id WHERE g.user_id = $1 ORDER BY t.code', [userId]);
    return {
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      theme: row.theme,
      accent: row.accent,
      onboardingCompletedAt: row.onboarding_completed_at ? new Date(row.onboarding_completed_at).toISOString() : null,
      pendingGuideRoles: row.pending_guide_roles ?? [],
      guideSeenRoles: row.guide_seen_roles ?? [],
      publicId: row.public_id,
      hasAvatar: row.has_avatar,
      jobTitle: row.job_title,
      phone: row.phone,
      locale: row.locale,
      departmentId: row.department_id,
      typeCodes: grants.rows.map((g) => g.code),
      roles: roles.rows.map((x) => x.code),
      sites: sites.rows.map((s) => ({ id: s.id, code: s.code, nameEn: s.name_en, nameAr: s.name_ar, isDefault: s.is_default })),
    };
  };
try { UserRepository.prototype.loadProfile = __proto_UserRepository_loadProfile; } catch { queueMicrotask(() => { UserRepository.prototype.loadProfile = __proto_UserRepository_loadProfile; }); }

export const RULES = new RuleRepository();

export interface AuthRecord {
  id: string;
  passwordHash: string;
  status: string;
  failedLogins: number;
  lockedUntil: Date | null;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  publicId: string;
  hasAvatar: boolean;
  jobTitle: string | null;
  phone: string | null;
  locale: 'en' | 'ar';
  /** The look the account picked; the web app applies it to every page. */
  theme: 'light' | 'dark' | 'reference';
  accent: 'steel' | 'cobalt' | 'clay';
  /** When this account finished the first-run onboarding; null until it has. */
  onboardingCompletedAt: string | null;
  /** Role guides this account still owes a look at, and the ones it has acknowledged. */
  pendingGuideRoles: string[];
  guideSeenRoles: string[];
  departmentId: string | null;
  typeCodes: string[];
  roles: RoleCode[];
  sites: { id: string; code: string; nameEn: string; nameAr: string; isDefault: boolean }[];
}
