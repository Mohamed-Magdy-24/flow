import Fastify from 'fastify';
import multipart from '@fastify/multipart';
import { describe, expect, it, vi } from 'vitest';
import { pdfFormRoutes } from '../../src/interfaces/http/routes/pdf-form-routes.js';
import { rulesForRoles } from './support/rules.js';

const TYPE_ID = '11111111-1111-4111-8111-111111111111';
const DOC_ID = '22222222-2222-4222-8222-222222222222';

function app() {
  const pdfForms = {
    uploadTemplate: vi.fn(async () => ({ kind: 'flat', fields: [] })),
    templateOf: vi.fn(async () => ({ fields: [], printOffsetX: 0, printOffsetY: 0 })),
    saveMap: vi.fn(async () => ({ fields: [], printOffsetX: 1, printOffsetY: 2 })),
    renderPaper: vi.fn(async () => ({ fileName: 'CDV-1-full.pdf', bytes: Buffer.from('%PDF-1.7') })),
  };
  const principal = {
    id: 'u1',
    roles: ['administrator'],
    siteIds: ['s1'],
    departmentId: null,
    managedDepartmentIds: [],
    roleFlags: { allSites: true, siteWideView: true, topApprover: false },
    rules: rulesForRoles(['administrator']),
    mustChangePassword: false,
  };
  const services = {
    pdfForms,
    pool: {},
    tokens: { verifyAccess: vi.fn(async () => ({ userId: 'u1', jti: 'j1' })) },
    accessRevocations: { isRevoked: vi.fn(async () => false) },
    users: { loadAuthenticatedPrincipal: vi.fn(async () => ({ principal, tokenRevoked: false })) },
  };
  const instance = Fastify();
  void instance.register(multipart);
  instance.setErrorHandler((err, _req, reply) => {
    const e = err as { httpStatus?: number; message: string };
    void reply.status(e.httpStatus ?? 500).send({ error: e.message });
  });
  pdfFormRoutes(instance, services as never);
  return { instance, pdfForms };
}

const auth = { authorization: 'Bearer token' };

describe('pdf form routes', () => {
  it('uploads, reads and maps a template behind the document-types capability', async () => {
    const { instance, pdfForms } = app();
    const boundary = '----flowtest';
    const body = `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="cdv.pdf"\r\nContent-Type: application/pdf\r\n\r\n%PDF-1.7\r\n--${boundary}--\r\n`;
    const upload = await instance.inject({
      method: 'POST',
      url: `/admin/document-types/${TYPE_ID}/pdf-template`,
      headers: { ...auth, 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload: body,
    });
    expect(upload.statusCode).toBe(201);
    expect(pdfForms.uploadTemplate).toHaveBeenCalled();

    const read = await instance.inject({ method: 'GET', url: `/admin/document-types/${TYPE_ID}/pdf-template`, headers: auth });
    expect(read.statusCode).toBe(200);

    const map = await instance.inject({
      method: 'PUT',
      url: `/admin/document-types/${TYPE_ID}/pdf-template/map`,
      headers: auth,
      payload: { fields: [], printOffsetX: 1, printOffsetY: 2 },
    });
    expect(map.statusCode).toBe(200);
    expect(pdfForms.saveMap).toHaveBeenCalled();
    await instance.close();
  });

  it('renders a paper as a PDF download and refuses anonymous callers', async () => {
    const { instance } = app();
    const rendered = await instance.inject({ method: 'GET', url: `/documents/${DOC_ID}/pdf-form?mode=inputs`, headers: auth });
    expect(rendered.statusCode).toBe(200);
    expect(rendered.headers['content-type']).toContain('application/pdf');
    expect(rendered.headers['content-disposition']).toContain('CDV-1-full.pdf');

    const anonymous = await instance.inject({ method: 'GET', url: `/documents/${DOC_ID}/pdf-form` });
    expect(anonymous.statusCode).toBe(401);
    await instance.close();
  });
});
