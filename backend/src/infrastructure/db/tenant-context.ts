import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * Tenant (site/location) context for one request or job.
 * The resolver is the authenticated principal: site ids come from
 * user_sites / role reach on the server, never from a client header,
 * subdomain or body field. withTransaction copies this into the
 * transaction-local GUCs app.user_id / app.site_ids that the RLS
 * phase-2 policies (migration 104) read.
 */
export interface TenantContext {
  userId: string;
  /** Sites the principal may reach; 'all' for cross-site roles. */
  siteIds: readonly string[] | 'all'; roles?: readonly string[];
}

const storage = new AsyncLocalStorage<TenantContext>();

export function runWithTenant<T>(ctx: TenantContext, fn: () => T): T {
  return storage.run(ctx, fn);
}

/** For the auth hook: bind the context to the rest of this request's async chain. */
export function enterTenant(ctx: TenantContext): void {
  storage.enterWith(ctx);
}

export function currentTenant(): TenantContext | undefined {
  return storage.getStore();
}

/** GUC value for app.site_ids: comma-joined uuids, '*' for all, '' when no context (jobs/bootstrap). */
export function tenantSiteGuc(ctx: TenantContext | undefined): string {
  if (!ctx) return '';
  return ctx.siteIds === 'all' ? '*' : ctx.siteIds.join(',');
}

export function tenantRolesGuc(roles:readonly string[]):string{return roles.join(',');}
