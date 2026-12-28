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
  /**
   * Sites the principal may reach; 'all' for cross-site roles. With
   * excludedSiteIds set, 'all' means every site except those — the typed
   * allExcept scope, which a plain id list cannot write.
   */
  siteIds: readonly string[] | 'all';
  excludedSiteIds?: readonly string[];
  roles?: readonly string[];
}

const storage = new AsyncLocalStorage<TenantContext>();

export function runWithTenant<T>(ctx: TenantContext, fn: () => T): T {
  return storage.run(ctx, fn);
}

/**
 * The explicit system context: cross-site, role 'system'. Only named
 * background/auth/bootstrap callers may use it (the timers in main.ts, the
 * unauthenticated auth and webhook routes, registration, seed CLI). A
 * transaction with no context at all is fail-closed (empty GUCs), never
 * silently system — see withTransaction in pool.ts.
 */
export function runAsSystem<T>(fn: () => T): T {
  return storage.run({ userId: 'system', siteIds: 'all', roles: ['system'] }, fn);
}

/** For the auth hook: bind the context to the rest of this request's async chain. */
export function enterTenant(ctx: TenantContext): void {
  storage.enterWith(ctx);
}

export function currentTenant(): TenantContext | undefined {
  return storage.getStore();
}

/**
 * GUC value for app.site_ids: comma-joined uuids, '*' for all, '!id,id' for
 * all-except (migration 113 teaches the RLS policies to read it; a policy
 * that does not know the '!' form matches no site, so it fails closed),
 * '' when no context (jobs/bootstrap).
 */
export function tenantSiteGuc(ctx: TenantContext | undefined): string {
  if (!ctx) return '';
  if (ctx.siteIds !== 'all') return ctx.siteIds.join(',');
  return ctx.excludedSiteIds?.length ? `!${ctx.excludedSiteIds.join(',')}` : '*';
}

export function tenantRolesGuc(roles:readonly string[]):string{return roles.join(',');}
