/**
 * Where the archive should look after a record is added.
 *
 * The list is filtered to the person's active location, while the add form lets him file the record
 * under any location he may file in. A record filed elsewhere was therefore invisible the moment it was
 * created - the page said "Nothing in the archive yet" about a record that existed (his bug report).
 * When the new record belongs to another location, the page moves its filter there so he sees what he
 * just added; otherwise the filter stays where he put it.
 */
export function siteFilterAfterAdd(currentFilter: string, createdSiteId: string | null | undefined): string | null {
  if (!createdSiteId) return null;
  if (!currentFilter || currentFilter === createdSiteId) return null;
  return createdSiteId;
}
