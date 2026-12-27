import type { ApprovedDestination } from '../../src/domain/approved-destination.js';

/**
 * Test destinations: the approved destination a fixture call belongs to.
 * Built as a literal (no judging) so refusal tests can hand the transport a
 * destination for a metadata/private address and watch it refuse.
 */
export function testDestination(
  url: string,
  opts: { allowPrivate?: boolean; basePath?: string; status?: ApprovedDestination['status'] } = {},
): ApprovedDestination {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    parsed = new URL('https://invalid.example/');
  }
  return {
    kind: 'registry',
    status: opts.status ?? 'approved',
    scheme: parsed.protocol === 'https:' ? 'https' : 'http',
    host: parsed.hostname.toLowerCase(),
    port: parsed.port ? Number(parsed.port) : parsed.protocol === 'https:' ? 443 : 80,
    basePath: opts.basePath ?? '/',
    allowPrivate: opts.allowPrivate ?? true,
  };
}

function safeBasePath(url: string): string {
  try {
    return new URL(url).pathname.replace(/\/+$/, '') || '/';
  } catch {
    return '/';
  }
}

/** A destination gate that approves everything, for service unit tests with fake pools. */
export const approvingGate = {
  ensurePending: async (url: string) => ({
    ...testDestination(url, { basePath: safeBasePath(url) }),
    kind: 'registry' as const,
    id: '00000000-0000-4000-8000-000000000001',
    purpose: 'manual' as const,
    note: null,
    requestedByUserId: null,
    requestedByName: null,
    approvedByUserId: null,
    approvedAt: null,
    revokedByUserId: null,
    revokedAt: null,
    createdAt: new Date(0).toISOString(),
    updatedAt: new Date(0).toISOString(),
  }),
  requireApproved: async (url: string) =>
    testDestination(url, { basePath: safeBasePath(url) }),
};
