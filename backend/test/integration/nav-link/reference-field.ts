import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { startHarness, type Harness } from '../harness.js';

export const h: { value: Harness } = { value: undefined as unknown as Harness };

export const tokens: Record<string, string> = {};

export const integrationId: { value: string } = { value: '' };

export const sourceId: { value: string } = { value: '' };

export const firstPaperCode: { value: string } = { value: '' };

export const external: {
  posts: { url: string; body: Record<string, unknown>; authorization: string | undefined }[];
  updates: { url: string; method: string; body: Record<string, unknown> }[];
  reads: string[];
  documents: Record<string, unknown>[];
  /** The code the system answered for each record it was given, keyed by the paper's number. */
  answers: Record<string, string>;
  issued: number;
  refuseWrites: boolean;
} = { posts: [], updates: [], reads: [], documents: [], answers: {}, issued: 0, refuseWrites: false };

export const server: { value: Server<typeof import("http").IncomingMessage, typeof import("http").ServerResponse> } = { value: undefined as unknown as Server<typeof import("http").IncomingMessage, typeof import("http").ServerResponse> };

export function startExternalSystem(): Promise<string> {
  server.value = createServer((req, res) => {
    const url = req.url ?? '';
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      const body = raw.length > 0 ? (JSON.parse(raw) as Record<string, unknown>) : {};
      if (req.method === 'GET' && url.startsWith('/$metadata')) {
        // What a NAV OData service publishes to this account: the record sets it may reach.
        res.writeHead(200, { 'content-type': 'application/xml' });
        res.end('<?xml version="1.0" encoding="utf-8"?><edmx:Edmx Version="1.0"><Schema Namespace="NAV">'
          + '<EntityContainer Name="NAV"><EntitySet Name="Documents" EntityType="NAV.Document"/>'
          + '<EntitySet Name="Purchase_Invoice" EntityType="NAV.PurchaseInvoice"/>'
          + '<EntitySet Name="Vendor" EntityType="NAV.Vendor"/></EntityContainer></Schema></edmx:Edmx>');
        return;
      }
      if (req.method === 'GET' && url.startsWith('/Documents')) {
        external.reads.push(url);
        res.writeHead(200, { 'content-type': 'application/json' });
        // OData v3, which is what NAV 2015 speaks: the collection is under results, not value.
        res.end(JSON.stringify({ results: external.documents }));
        return;
      }
      if (req.method === 'POST' && url.startsWith('/Documents')) {
        external.posts.push({ url, body, authorization: req.headers.authorization });
        if (external.refuseWrites) {
          res.writeHead(500, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ error: { message: 'The posting date is not open' } }));
          return;
        }
        external.issued += 1;
        const code = `NAV-${String(100000 + external.issued)}`;
        external.answers[String(body.Document_No)] = code;
        res.writeHead(201, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ No: code, Description: body.Description ?? '' }));
        return;
      }
      if (req.method === 'DELETE' && url.startsWith('/Documents')) {
        external.updates.push({ url, method: req.method, body });
        res.writeHead(204);
        res.end();
        return;
      }
      if ((req.method === 'PATCH' || req.method === 'MERGE') && url.startsWith('/Documents')) {
        external.updates.push({ url, method: req.method, body });
        res.writeHead(204);
        res.end();
        return;
      }
      res.writeHead(404, { 'content-type': 'application/json' });
      res.end('{}');
    });
  });
  return new Promise((resolve) => {
    server.value.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${(server.value.address() as AddressInfo).port}`));
  });
}

beforeAll(async () => {
  h.value = await startHarness({ INTEGRATION_SECRET_KEY: 'test-integration-key-0123456789' });
  for (const key of ['cfo', 'gm', 'employee', 'deptmanager']) tokens[key] = await h.value.login(key);
  const serviceUrl = await startExternalSystem();

  // The document type declares a reference field: written by the system of record, never by the person.
  const types = await h.value.call('GET', '/admin/document-types', { token: tokens.cfo! });
  const pr = types.body.items.find((t: { code: string }) => t.code === 'PR');
  const saved = await h.value.call('PUT', `/admin/document-types/${pr.id}`, {
    token: tokens.cfo!,
    body: {
      nameEn: pr.nameEn,
      nameAr: pr.nameAr,
      creatorRoles: pr.creatorRoles,
      amountRequired: pr.formSchema.amountRequired,
      minAttachments: pr.minAttachments,
      enabled: pr.enabled,
      requiresSignature: pr.requiresSignature,
      allowSelfPayment: pr.allowSelfPayment,
      fields: [
        ...pr.formSchema.fields.map((f: Record<string, unknown>) => ({
          key: f.key,
          type: f.type,
          required: f.required,
          labelKey: f.labelKey,
          ...(f.options ? { options: f.options } : {}),
          ...(f.maxLength ? { maxLength: f.maxLength } : {}),
        })),
        { key: 'navCode', type: 'text', required: false, labelKey: 'custom.navCode', labelEn: 'NAV code', labelAr: 'كود ناف', reference: true },
      ],
      terminalState: pr.terminalState,
      steps: pr.steps.map((s: Record<string, unknown>) => ({ roleCode: s.roleCode, resolver: s.resolver, actionKind: s.actionKind, returnTo: s.returnTo, requiresSignature: s.requiresSignature })),
      statuses: pr.statuses.map((s: Record<string, unknown>) => ({ code: s.code, nameEn: s.nameEn, nameAr: s.nameAr })),
    },
  });
  expect(saved.status).toBe(200);

  const created = await h.value.call('POST', '/integrations', { token: tokens.cfo!, body: { code: 'NAV', nameEn: 'NAV', nameAr: 'ناف', enabled: true } });
  expect(created.status).toBe(201);
  integrationId.value = created.body.id as string;

  const source = await h.value.call('POST', `/integrations/${integrationId.value}/sources`, {
    token: tokens.cfo!,
    body: { kind: 'odata', name: 'NAV 2015', serviceUrl, entitySet: 'Documents', keyField: 'No', top: 10, headers: {}, secret: 'nav-service-token' },
  });
  expect(source.status).toBe(201);
  sourceId.value = source.body.id as string;
}, 180_000);

afterAll(async () => {
  await new Promise<void>((resolve) => server.value.close(() => resolve()));
  await h.value?.stop();
});

export async function paperAtFirstStage(summary: string): Promise<{ id: string; number: string }> {
  const created = await h.value.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'PR', siteId: h.value.sites.F1, summary, payload: { description: 'Spare parts for line 2', requiredBy: '2026-12-31' } },
  });
  expect(created.status).toBe(201);
  const id = created.body.id as string;
  const detail = await h.value.call('GET', `/documents/${id}`, { token: tokens.employee! });
  const submitted = await h.value.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: detail.body.version } });
  expect(submitted.status).toBe(204);
  const after = await h.value.call('GET', `/documents/${id}`, { token: tokens.employee! });
  expect(after.body.status).toBe('IN_REVIEW');
  expect(after.body.currentStep).toBe(1);
  return { id, number: after.body.number as string };
}

describe('a reference field', () => {
  it('is declared on the type, kept out of the form, and a paper with no code says so', async () => {
    const created = await h.value.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'PR', siteId: h.value.sites.F1, summary: 'No code yet', payload: { description: 'Nothing posted', requiredBy: '2026-12-31' } },
    });
    expect(created.status).toBe(201);
    const detail = await h.value.call('GET', `/documents/${created.body.id}`, { token: tokens.employee! });
    expect(detail.status).toBe(200);
    const field = detail.body.fields.find((f: { key: string }) => f.key === 'navCode');
    expect(field.reference).toBe(true);
    // The reference field is not part of what the person fills, so it is not a payload key.
    const refused = await h.value.call('PATCH', `/documents/${created.body.id}`, {
      token: tokens.employee!,
      body: { version: detail.body.version, summary: 'No code yet', payload: { description: 'Nothing posted', requiredBy: '2026-12-31', navCode: 'typed-by-hand' } },
    });
    expect(refused.status).toBe(422);
    const shown = detail.body.references.find((r: { fieldKey: string }) => r.fieldKey === 'navCode');
    expect(shown.value).toBeNull();
    expect(shown.writtenAt).toBeNull();
    expect(detail.body.systemEvents).toEqual([]);
  });
});
