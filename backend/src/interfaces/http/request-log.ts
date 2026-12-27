import { currentTenant } from '../../infrastructure/db/tenant-context.js';

/** What a request log line keeps: method, path, request id and tenant sites. The query string is dropped because it can carry tickets. */
export function requestLogView(req: { method?: string; url?: string; id?: unknown }): { method?: string; url: string; id?: unknown; sites?: string } {
  const tenant = currentTenant();
  return {
    method: req.method,
    url: (req.url ?? '').split('?')[0] ?? '',
    id: req.id,
    ...(tenant ? { sites: tenant.siteIds === 'all' ? (tenant.excludedSiteIds?.length ? `!${tenant.excludedSiteIds.join(',')}` : '*') : tenant.siteIds.join(',') } : {}),
  };
}
