import { createHash } from 'node:crypto';
import type { FastifyInstance, FastifyReply } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { can } from '../../../domain/capabilities.js';
import { siteScope } from '../../../domain/authorization.js';
import { forbiddenBecause, notFound } from '../../../shared/errors.js';
import { actOnNotification, notificationActions, pushActionPayload } from '../../../application/productivity/notification-action.js';
import { evaluateSetup } from '../../../application/productivity/setup-assistant.js';
import { ReportsService } from '../../../application/productivity/reports-service.js';
import { toCsv, toPdf, toXlsx, type TableData } from '../../../application/productivity/tabular-export.js';
import { sendWhatsAppTemplate, whatsAppConfigFromEnv, whatsAppLink, whatsAppStatus } from '../../../application/productivity/whatsapp.js';
import { DemoDataService } from '../../../application/productivity/demo-data.js';
import { WhatsAppDeliveries } from '../../../application/productivity/whatsapp-deliveries.js';
import { whatsAppDeliveryRoutes } from './whatsapp-delivery-routes.js';

const emailBody = z.object({
  rawEmail: z.string().min(1).max(1_000_000),
  typeCode: z.string().max(32).optional(),
  siteId: z.string().uuid().optional(),
}).strict();
const actBody = z.object({
  action: z.enum(['approve', 'return']),
  version: z.number().int().min(1),
  comment: z.string().max(1000).optional(),
}).strict();
const idParam = z.object({ id: z.string().uuid() });
const formatQuery = z.object({ format: z.enum(['csv', 'xlsx', 'pdf', 'json']).default('csv') }).strict();
const whatsAppBody = z.object({
  phone: z.string().min(8).max(24),
  message: z.string().min(1).max(1000),
  // Raw cap only; the domain collapses whitespace and refuses an
  // empty/over-long value as invalid_parameters (never truncates).
  parameters: z.array(z.string().max(1000)).max(10).default([]),
}).strict();

const MIME = { csv: 'text/csv; charset=utf-8', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pdf: 'application/pdf' } as const;

async function sendTable(reply: FastifyReply, table: TableData, format: 'csv' | 'xlsx' | 'pdf' | 'json', stem: string) {
  if (format === 'json') return { title: table.title, headers: table.headers, rows: table.rows };
  const bytes = format === 'csv' ? toCsv(table) : format === 'xlsx' ? toXlsx(table) : await toPdf(table);
  reply.header('content-type', MIME[format]);
  reply.header('x-content-type-options', 'nosniff');
  reply.header('content-disposition', `attachment; filename="${stem}.${format}"`);
  reply.header('x-content-sha256', createHash('sha256').update(bytes).digest('hex'));
  return reply.send(bytes);
}

export function productivityRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };
  const reports = new ReportsService(s.pool);

  /** Email-to-paper: the sender must be the signed-in account, so a forwarded mail cannot forge a paper. */
  app.post('/productivity/email-paper', guard, async (req, reply) => {
    const p = requirePrincipal(req);
    const body = parse(emailBody, req.body);
    const result = await s.emailPaper.ingestAs(p, body.rawEmail, { typeCode: body.typeCode, siteId: body.siteId });
    if (result.replayed) reply.header('idempotency-replayed', 'true');
    return reply.status(201).send(result);
  });

  /**
   * Mailbox poller health (#55): configured/enabled, last poll, last error
   * category and counts — never the host, user or password. Operational
   * detail, so integration administrators only; other accounts simply do
   * not see the card (the UI hides it on refusal, like demo data).
   */
  app.get('/productivity/email-imap/status', guard, async (req) => {
    const p = requirePrincipal(req);
    if (!can(p, 'admin.integrations')) throw forbiddenBecause('cannot_view_mailbox', 'Your account cannot see mailbox polling status');
    return s.imapPoller.status();
  });

  /** Approve / return from the notification itself; authority checks stay in the lifecycle service. */
  app.post('/notifications/:id/act', guard, async (req) => {
    const p = requirePrincipal(req);
    const body = parse(actBody, req.body);
    const { id } = parse(idParam, req.params);
    const res = await s.pool.query(
      'SELECT id, document_id, event, payload FROM notifications WHERE id = $1 AND user_id = $2', [id, p.id],
    );
    const row = res.rows[0];
    if (!row) throw notFound('Notification not found');
    const notification = { id: row.id, documentId: row.document_id, event: row.event, payload: row.payload ?? {} };
    const acted = await actOnNotification({
      approve: (principal, documentId, version) => s.documentLifecycle.approve(principal, documentId, version),
      returnDocument: (principal, documentId, version, comment) => s.documentLifecycle.returnDocument(principal, documentId, version, comment),
      markRead: (userId, notificationId) => s.notifications.markRead(s.pool, userId, notificationId),
    }, p, notification, body.action, body.version, body.comment);
    return { ...acted, actions: notificationActions(notification), push: pushActionPayload(notification) };
  });

  app.get('/audit-log/export', guard, async (req, reply) => {
    const p = requirePrincipal(req);
    if (!can(p, 'admin.audit')) throw forbiddenBecause('cannot_view_audit', 'Your account cannot export the audit log');
    const { format } = parse(formatQuery, req.query);
    const rows: (string | number | null)[][] = [];
    const cap = 5000;
    for (let offset = 0; offset < cap; offset += 500) {
      const page = await s.audit.list(s.pool, { scope: siteScope(p) }, { limit: 500, offset });
      for (const item of page.items) {
        rows.push([item.seq, item.at, item.actorName, item.actorEmail, item.entity, item.entityId, item.action, item.documentNumber,
          item.before === null ? null : JSON.stringify(item.before), item.after === null ? null : JSON.stringify(item.after)]);
      }
      if (page.items.length < 500) break;
    }
    return sendTable(reply, {
      title: 'Audit log',
      headers: ['Seq', 'At', 'Actor', 'Actor email', 'Entity', 'Entity id', 'Action', 'Document', 'Before', 'After'],
      rows,
    }, format, 'audit-log');
  });

  for (const [path, load, stem] of [
    ['/reports/departments', (p: ReturnType<typeof requirePrincipal>) => reports.byDepartment(p), 'papers-by-department'],
    ['/reports/people', (p: ReturnType<typeof requirePrincipal>) => reports.byPerson(p), 'papers-by-person'],
  ] as const) {
    app.get(path, guard, async (req, reply) => {
      const p = requirePrincipal(req);
      if (!can(p, 'reports.download.summary')) throw forbiddenBecause('cannot_download_report', 'Downloading this report is not allowed for your account');
      return sendTable(reply, await load(p), parse(formatQuery, req.query).format, stem);
    });
  }

  app.get('/setup-assistant', guard, async () => evaluateSetup(await reports.setupCounts()));

  app.get('/productivity/whatsapp/status', guard, async () => whatsAppStatus(whatsAppConfigFromEnv(process.env)));
  whatsAppDeliveryRoutes(app, s, guard);

  // In-app demo data (#51): marked demo drafts + demo-location toggle, top approver only.
  const demoData = new DemoDataService(s.pool, {
    createDraft: (p, input) => s.documentLifecycle.createDraft(p, input),
    deleteDraft: (p, id, version) => s.documentLifecycle.deleteDraft(p, id, version),
    audit: s.audit,
  });
  app.get('/admin/demo-data', guard, async (req) => demoData.status(requirePrincipal(req)));
  app.post('/admin/demo-data', guard, async (req) => {
    const body = parse(z.object({ action: z.enum(['create', 'remove', 'tenant_on', 'tenant_off']) }).strict(), req.body);
    const p = requirePrincipal(req);
    if (body.action === 'create') return demoData.create(p);
    if (body.action === 'remove') return demoData.remove(p);
    return body.action === 'tenant_on' ? demoData.tenantOn(p) : demoData.tenantOff(p);
  });

  app.post('/productivity/whatsapp/send', guard, async (req) => {
    const p = requirePrincipal(req);
    const body = parse(whatsAppBody, req.body);
    // Automatic sending speaks as the company number: announcement-gated and audited; others get the manual wa.me link.
    if (!can(p, 'communication.announce')) {
      return {
        sent: false, reason: 'manual_only',
        detail: 'Automatic sending is for announcement senders; open the link to send from your own WhatsApp.',
        manualLink: whatsAppLink(body.phone, body.message),
      };
    }
    const result = await sendWhatsAppTemplate(whatsAppConfigFromEnv(process.env), body.phone, body.parameters, body.message);
    // The ledger row the delivery webhook later moves to delivered/read/failed.
    if (result.sent) await new WhatsAppDeliveries(s.pool).recordSent(p.id, body.phone, result.providerMessageId);
    await s.audit.append(s.pool, {
      actorId: p.id, entity: 'whatsapp', entityId: null, action: 'send',
      before: null,
      // Count only, never the values: they can name a paper or a person.
      after: { sent: result.sent, parameterCount: body.parameters.length, ...(result.sent ? {} : { reason: result.reason }) },
    });
    return result.sent ? { ...result, manualLink: null } : { ...result, manualLink: result.manualLink ?? whatsAppLink(body.phone, body.message) };
  });
}
