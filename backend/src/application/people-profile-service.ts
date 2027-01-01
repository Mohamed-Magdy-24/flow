import type pg from 'pg';
import { forbidden, notFound } from '../shared/errors.js';
import { can } from '../domain/capabilities.js';
import type { Principal } from '../domain/authorization.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';
import type { MonitoringService } from './monitoring-service/monitoring-service.js';
import type { PersonRow } from './monitoring-service/paper-aggregates.js';

export interface PersonProfile {
  id: string;
  fullName: string;
  publicId: string;
  hasAvatar: boolean;
  jobTitle: string | null;
  departmentNameEn: string | null;
  departmentNameAr: string | null;
  sites: { id: string; code: string; nameEn: string; nameAr: string }[];
  roles: string[];
  /** The figures of a person, for a viewer who holds the monitoring capability; null otherwise. */
  figures: PersonRow | null;
}

/**
 * A colleague's profile: the facts the system already holds, and nothing invented. His section 15 asks
 * that the new-member notice open the person's profile; this is what it opens.
 *
 * Who may open it: someone who shares a location with that person, or an account that administers
 * people or monitoring. The figures are the monitoring screen's own numbers, and they are only
 * attached for a viewer who may open that screen - the profile never becomes a way around it.
 */
export class PeopleProfileService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly users: UserRepository,
    private readonly monitoring: MonitoringService,
  ) {}

  async profile(p: Principal, userId: string): Promise<PersonProfile> {
    const person = await this.users.loadProfile(this.pool, userId);
    if (!person) throw notFound('Person not found');
    const mine = await this.users.loadProfile(this.pool, p.id);
    const shared = (mine?.sites ?? []).some((s) => person.sites.some((other) => other.id === s.id));
    if (!shared && !can(p, 'manageUserRoles') && !can(p, 'monitoring')) throw forbidden('You cannot open this profile');

    const department = person.departmentId
      ? (await this.pool.query('SELECT name_en, name_ar FROM departments WHERE id = $1', [person.departmentId])).rows[0]
      : undefined;
    return {
      id: person.id,
      fullName: person.fullName,
      publicId: person.publicId,
      hasAvatar: person.hasAvatar,
      jobTitle: person.jobTitle ?? null,
      departmentNameEn: (department?.name_en as string | undefined) ?? null,
      departmentNameAr: (department?.name_ar as string | undefined) ?? null,
      sites: person.sites.map((s) => ({ id: s.id, code: s.code, nameEn: s.nameEn, nameAr: s.nameAr })),
      roles: person.roles,
      // The finance team's per-person figures; the department-scoped view stays on its own screen, so a
      // profile never becomes a second way to read someone's numbers.
      figures: can(p, 'reports.monitoring') ? await this.figuresFor(p, userId) : null,
    };
  }

  private async figuresFor(p: Principal, userId: string): Promise<PersonRow | null> {
    const { items } = await this.monitoring.people(p, new Date().getFullYear(), undefined);
    return items.find((row) => row.userId === userId) ?? null;
  }
}
