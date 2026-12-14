import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { invoiceDataInput, type InvoiceDataInput } from '../../../application/eta-invoice-service.js';
import { issuerProfileInput, taxCodeInput, type IssuerProfileInput, type TaxCodeInput } from '../../../application/eta-settings-service.js';

const documentId = z.object({ id: z.string().uuid() });
const siteQuery = z.object({ siteId: z.string().uuid() });
const taxCodePath = z.object({ code: z.string().min(1).max(10), subtype: z.string().max(10).optional() });

/**
 * ETA e-invoicing: a factory's identity and tax codes, the invoice data that comes off a paper, and
 * the document built, signed and submitted from it.
 *
 * No route here returns the client secret. The profile says whether one is stored, never what it is.
 */
export function etaRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.get('/eta/profile', guard, async (req) => s.etaSettings.profile(requirePrincipal(req), parse(siteQuery, req.query).siteId));

  app.put('/eta/profile', guard, async (req, reply) => {
    const { siteId } = parse(siteQuery, req.query);
    await s.etaSettings.saveProfile(requirePrincipal(req), siteId, parse(issuerProfileInput, req.body) as IssuerProfileInput);
    return reply.status(204).send();
  });

  app.get('/eta/tax-codes', guard, async (req) => s.etaSettings.taxCodes(requirePrincipal(req), parse(siteQuery, req.query).siteId));

  app.put('/eta/tax-codes', guard, async (req, reply) => {
    const { siteId } = parse(siteQuery, req.query);
    await s.etaSettings.saveTaxCode(requirePrincipal(req), siteId, parse(taxCodeInput, req.body) as TaxCodeInput);
    return reply.status(204).send();
  });

  app.delete('/eta/tax-codes/:code/:subtype', guard, async (req, reply) => {
    const { siteId } = parse(siteQuery, req.query);
    const path = parse(taxCodePath, req.params);
    await s.etaSettings.deleteTaxCode(requirePrincipal(req), siteId, path.code, path.subtype ?? '');
    return reply.status(204).send();
  });

  app.delete('/eta/tax-codes/:code', guard, async (req, reply) => {
    const { siteId } = parse(siteQuery, req.query);
    const path = parse(taxCodePath, req.params);
    await s.etaSettings.deleteTaxCode(requirePrincipal(req), siteId, path.code, '');
    return reply.status(204).send();
  });

  app.get('/documents/:id/eta', guard, async (req) => {
    const { id } = parse(documentId, req.params);
    return s.etaInvoices.read(requirePrincipal(req), id);
  });

  app.put('/documents/:id/eta', guard, async (req, reply) => {
    const { id } = parse(documentId, req.params);
    await s.etaInvoices.saveData(requirePrincipal(req), id, parse(invoiceDataInput, req.body) as InvoiceDataInput);
    return reply.status(204).send();
  });

  app.post('/documents/:id/eta/generate', guard, async (req) => {
    const { id } = parse(documentId, req.params);
    return s.etaInvoices.generate(requirePrincipal(req), id);
  });

  app.post('/documents/:id/eta/sign', guard, async (req) => {
    const { id } = parse(documentId, req.params);
    return s.etaSigning.sign(requirePrincipal(req), id);
  });

  app.post('/documents/:id/eta/submit', guard, async (req) => {
    const { id } = parse(documentId, req.params);
    return s.etaSubmissions.submit(requirePrincipal(req), id);
  });

  app.get('/documents/:id/eta/attempts', guard, async (req) => {
    const { id } = parse(documentId, req.params);
    return s.etaSubmissions.attempts(requirePrincipal(req), id);
  });

  /** Whether this installation can sign at all, and where the bridge is, so the screen can say so. */
  app.get('/eta/bridge', guard, async () => ({
    configured: s.etaSigning.bridgeConfigured,
  }));
}
