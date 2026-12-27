import { safeDownloadStem } from '../../download-headers.js';
import { statusWords } from '../../../../domain/document-statuses.js';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../../context.js';
import { requirePrincipal } from '../../context.js';
import { parse } from '../../validation.js';
import { htmlToPdf, renderVoucherHtml } from '../../../../infrastructure/pdf/voucher-pdf.js';
import { versionBody } from './document-route-inputs.js';
import { registerDocumentActionRoutes } from './document-action-routes.js';

export function registerDocumentPdfRoute(app: FastifyInstance, s: Services, __prev: Awaited<ReturnType<typeof registerDocumentActionRoutes>>) {
const { guard, action } = __prev;
app.get('/documents/:id/pdf', guard, async (req, reply) => {
    const { id } = parse(z.object({ id: z.string().uuid() }), req.params);
    const { lang } = parse(z.object({ lang: z.enum(['en', 'ar']).default('en') }), req.query ?? {});
    const { detail, typeNameEn, typeNameAr, signatures, fields, signaturePlacements } = await s.documentReads.voucher(requirePrincipal(req), id);
    // The sheet prints the status in its own language, never the bare code. The fallback is the domain's
    // own list - the same words the printed sheet falls back to - so one paper cannot be described two
    // ways by its two artifacts.
    const statusEntry = detail.currentStatus;
    const statusName = (lang === 'ar' ? statusEntry?.nameAr ?? statusEntry?.nameEn : statusEntry?.nameEn ?? statusEntry?.nameAr) ?? statusWords(detail.status, lang);
    const roleRows = await s.pool.query<{ code: string; name_en: string; name_ar: string }>('SELECT code, name_en, name_ar FROM roles');
    const roleNames = Object.fromEntries(roleRows.rows.map((r) => [r.code, { en: r.name_en, ar: r.name_ar }]));
    const link = `${s.config.webUrl}/documents/${id}`;
    const html = renderVoucherHtml(
      {
        number: detail.number,
        id: detail.id,
        typeCode: detail.typeCode,
        typeName: lang === 'ar' ? typeNameAr : typeNameEn,
        siteCode: detail.siteCode,
        status: detail.status,
        statusName,
        summary: detail.summary,
        // Absent when the account may not see the amount: the sheet prints nothing rather than a blank.
        amount: detail.amount ?? null,
        currency: detail.currency,
        creatorName: detail.creatorName,
        revision: detail.revision,
        payload: detail.payload,
        fields,
        payment: detail.payment,
        steps: detail.steps as { step_no: number; revision: number; decision: string | null; assignee_name: string | null; decided_at: string | null; signed: boolean }[],
        workflowSteps: detail.workflowSteps,
        roleNames,
        signatures,
        signaturePlacements,
      },
      lang,
      link,
    );
    const pdf = await htmlToPdf(html, s.config.chromePath, { noSandbox: s.config.chromeNoSandbox });
    return reply
      .header('content-disposition', `attachment; filename="${safeDownloadStem(detail.number ?? id)}.pdf"`)
      .type('application/pdf')
      .send(pdf);
  });
action('withdraw', (p, id, b, idem) => s.documentLifecycle.withdraw(p, id, b.version, idem), versionBody);
return { ...__prev, guard, action };
}

export function documentRoutes(app: FastifyInstance, s: Services): void {
const __s1 = registerDocumentActionRoutes(app, s);
const __s2 = registerDocumentPdfRoute(app, s, __s1);
}
