/**
 * The people assigned to one location: by their own location list, or by the location of their
 * department. His section 8: departments, employees and papers are partitioned per location.
 */
export function filterUsersAtLocation<T extends { siteIds: string[]; departmentId: string | null }>(
  users: readonly T[], siteId: string, departmentSite: ReadonlyMap<string, string>,
): T[] {
  return users.filter((u) => u.siteIds.includes(siteId)
    || (u.departmentId !== null && departmentSite.get(u.departmentId) === siteId));
}
