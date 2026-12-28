import type { PortalEnvironment } from './eta-portal-client.js';

export interface PortalCompany {
  name: string | null;
  taxRegistrationNumber: string | null;
}

export interface PortalPaper {
  uuid: string;
  internalId: string | null;
  type: string | null;
  status: string | null;
  issueDate: string | null;
  receiverName: string | null;
  totalAmount: string | null;
  currency: string | null;
}

export type PortalAction = 'accept' | 'reject' | 'cancel';

export interface PortalSearch {
  q?: string;
  type?: string;
  from?: string;
  to?: string;
  page: number;
  pageSize: number;
}

export class PortalRefused extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export interface PortalClientOptions {
  /** Overrides the published hosts, for a mock server in tests. */
  readonly endpoints?: { readonly [K in PortalEnvironment]: string };
  readonly timeoutMs?: number;
  readonly fetchImpl?: typeof fetch;
  /** Seam for tests: how a hostname is resolved (once per hop), so no test resolves a real ETA host. */
  readonly resolveHost?: (hostname: string) => Promise<readonly string[]>;
}

export const asString = (value: unknown): string | null =>
  typeof value === 'string' && value.length > 0 ? value : typeof value === 'number' ? String(value) : null;
