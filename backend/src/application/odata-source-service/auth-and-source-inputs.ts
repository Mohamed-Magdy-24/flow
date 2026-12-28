import { z } from 'zod';
import { conflict, invalid, notFound } from '../../shared/errors.js';
import { resolveSealedHeaders } from '../sealed-headers-store.js';
import { HeadersUnsealableError, type SealedHeadersRow } from '../../domain/sealed-headers.js';
import { judgeOutboundUrl } from '../../domain/outbound-url.js';
import { ENTITY_SET_PATTERN } from '../../domain/approved-destination.js';
import { ODataSourceService } from './odata-source-service.js';

export const __ODataSourceService_authFor: ODataSourceService['authFor'] = function(this: ODataSourceService, source: {[key: string]: unknown}) {
    const secret = this.secrets.open((source.secret_cipher as string | null) ?? null);
    const stored = String(source.auth_mode ?? '');
    const mode: SourceAuthMode =
      stored === 'none' || stored === 'basic' || stored === 'ntlm' || stored === 'bearer'
        ? stored
        : secret
          ? 'bearer'
          : 'none';
    return {
      mode,
      username: String(source.auth_username ?? ''),
      domain: String(source.auth_domain ?? ''),
      secret,
    };
  };

export const __ODataSourceService_pullUrl: ODataSourceService['pullUrl'] = function(this: ODataSourceService, source: {[key: string]: unknown}, top?: number) {
    const base = String(source.service_url).replace(/\/+$/, '');
    const url = new URL(`${base}/${String(source.entity_set)}`);
    url.searchParams.set('$top', String(top ?? source.top_limit ?? 10));
    if (source.filter) url.searchParams.set('$filter', String(source.filter));
    if (source.select_fields) url.searchParams.set('$select', String(source.select_fields));
    if (source.order_by) url.searchParams.set('$orderby', String(source.order_by));
    return url.toString();
  };

export const __ODataSourceService_load: ODataSourceService['load'] = async function(this: ODataSourceService, integrationId: string, sourceId: string) {
    // Explicit columns, never s.*: secret_cipher and the header columns
    // are not readable by the runtime role (migrations 121/122). Both
    // ciphers come through definer accessors, which answer only for
    // system, the connection owner, or a live share on a company
    // connection -- the same reach the callers' assertUsable/
    // assertOwnerOf already checked. The opened header map below is
    // internal call material only; DTOs use maskedHeadersForDto.
    const r = await this.pool.query(
      `SELECT s.id, s.integration_id, s.kind, s.name, s.service_url, s.entity_set, s.filter,
              s.select_fields, s.order_by, s.top_limit, s.key_field, flow_source_headers_sealed(s.id) AS headers_sealed,
              flow_source_secret_cipher(s.id) AS secret_cipher,
              s.auth_mode, s.auth_username, s.auth_domain,
              s.archive_title_field, s.archive_date_field, s.archive_type_field,
              s.owner_user_id, s.created_at, s.updated_at, i.enabled
       FROM integration_sources s JOIN integrations i ON i.id = s.integration_id WHERE s.id = $1 AND s.integration_id = $2`,
      [sourceId, integrationId],
    );
    if (r.rowCount === 0) throw notFound('Source not found');
    if (!r.rows[0].enabled) throw conflict('This integration is turned off');
    const source = r.rows[0] as {[key: string]: unknown};
    try {
      source.headers = await resolveSealedHeaders(this.pool, this.secrets, 'integration_sources', sourceId, source.headers_sealed as SealedHeadersRow | null);
    } catch (err) {
      if (err instanceof HeadersUnsealableError) throw invalid(err.message, { headers: 'unsealable' });
      throw err;
    }
    delete source.headers_sealed;
    return { source };
  };

export const sourceInput = z
  .object({
    kind: z.literal('odata').default('odata'),
    name: z.string().trim().min(1).max(120),
    serviceUrl: z
      .string()
      .url()
      .max(2000)
      .superRefine((value, ctx) => {
        const verdict = judgeOutboundUrl(value);
        if (!verdict.ok) ctx.addIssue({ code: z.ZodIssueCode.custom, message: verdict.reason });
      }),
    // A NAV record set may carry its company: Company('CRONUS')/Purchase_Invoice.
    entitySet: z.string().trim().max(200).regex(ENTITY_SET_PATTERN),
    filter: z.string().max(2000).nullable().optional(),
    selectFields: z.string().max(1000).nullable().optional(),
    orderBy: z.string().max(200).nullable().optional(),
    top: z.number().int().min(1).max(200).default(10),
    keyField: z.string().trim().min(1).max(60).default('id'),
    headers: z.record(z.string(), z.string().max(1000)).default({}),
    /**
     * How the source proves who it is. NAV decides this by its credential type:
     * Windows wants NTLM with the Windows username and password, NavUserPassword
     * wants Basic with the username and the web-service access key as password.
     * Bearer is for services that issue a token; none is for an open service.
     */
    authMode: z.enum(['none', 'bearer', 'basic', 'ntlm']).optional(),
    authUsername: z.string().trim().max(200).nullable().optional(),
    authDomain: z.string().trim().max(200).nullable().optional(),
    /** Which record fields the Navision archive view reads as title, date and type. */
    archiveTitleField: z.string().trim().max(80).nullable().optional(),
    archiveDateField: z.string().trim().max(80).nullable().optional(),
    archiveTypeField: z.string().trim().max(80).nullable().optional(),
    /** Written once, never returned: the password, access key or token the auth mode needs. */
    secret: z.string().min(1).max(4000).nullable().optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    if ((v.authMode === 'basic' || v.authMode === 'ntlm') && !v.authUsername) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'This sign-in needs a username', path: ['authUsername'] });
    }
    if (v.authMode && v.authMode !== 'none' && !v.secret) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'This sign-in needs its password, access key or token', path: ['secret'] });
    }
  });

export const writeBackInput = z
  .object({
    key: z.string().trim().min(1).max(200),
    values: z.record(z.string(), z.unknown()),
  })
  .strict();

export type SourceInput = z.infer<typeof sourceInput>;

export type WriteBackInput = z.infer<typeof writeBackInput>;

export interface PullResult {
  url: string;
  status: number;
  records: number;
  created: number;
  skipped: number;
  documents: string[];
}

export interface SourceAnswer {
  url: string;
  status: number;
  ok: boolean;
  body: string;
  failure: string | null;
}

export type SourceAuthMode = 'none' | 'bearer' | 'basic' | 'ntlm';

export interface SourceTestResult {
  ok: boolean;
  diagnosis: 'ok' | 'auth' | 'not_found' | 'tls' | 'unreachable' | 'http' | 'not_odata';
  status: number;
  latencyMs: number;
  message: string;
}

export interface NavArchivePaper {
  key: string;
  title: string;
  date: string | null;
  type: string;
  fields: {[key: string]: string};
}

export interface WriteBackResult {
  url: string;
  status: number;
  ok: boolean;
  body: string;
  callId: string;
}
