import { createHash } from 'node:crypto';
import type { FastifyInstance, FastifyReply } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { can } from '../../../domain/capabilities.js';
import { siteScope } from '../../../domain/authorization.js';
import { forbidden, invalid, notFound } from '../../../shared/errors.js';
import { parseEmailPaper } from '../../../application/productivity/email-paper.js';
import { actOnNotification, notificationActions, pushActionPayload } from '../../../application/productivity/notification-action.js';
import { evaluateSetup } from '../../../application/productivity/setup-assistant.js';
import { ReportsService } from '../../../application/productivity/reports-service.js';
import { toCsv, toPdf, toXlsx, type TableData } from '../../../application/productivity/tabular-export.js';
import { sendWhatsAppTemplate, whatsAppConfigFromEnv, whatsAppLink, whatsAppStatus } from '../../../application/productivity/whatsapp.js';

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
  parameters: z.array(z.string().max(500)).max(10).default([]),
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
    let parsed;
    try {
      parsed = parseEmailPaper(body.rawEmail);
    } catch {
      throw invalid('That email could not be read as a paper', { rawEmail: 'unreadable' });
    }
    const me = await s.pool.query<{ email: string }>('SELECT email FROM users WHERE id = $1', [p.id]);
    if (!parsed.from || parsed.from !== me.rows[0]?.email.toLowerCase()) {
      throw forbidden('The email sender must be your own account address');
    }
    const typeCode = (body.typeCode ?? parsed.typeCode ?? '').toUpperCase();
    const siteId = body.siteId ?? parsed.siteId;
    if (!typeCode) throw invalid('Name the paper type, e.g. subject "[CDV] ..."', { typeCode: 'required' });
    if (!siteId) throw invalid('Name the location for this paper', { siteId: 'required' });
    const result = await s.documentLifecycle.createDraftIdempotent(p, {
      typeCode, siteId, summary: parsed.summary, amount: parsed.amount, currency: parsed.currency, payload: parsed.payload,
    }, { key: parsed.dedupeKey, method: 'POST', path: '/productivity/email-paper' });
    if (result.replayed) reply.header('idempotency-replayed', 'true');
    return reply.status(201).send({ document: result.document, replayed: result.replayed, attachments: parsed.attachments });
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
    if (!can(p, 'admin.audit')) throw forbidden('Your account cannot export the audit log');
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
      if (!can(p, 'reports.download.summary')) throw forbidden('Downloading this report is not allowed for your account');
      return sendTable(reply, await load(p), parse(formatQuery, req.query).format, stem);
    });
  }

  app.get('/setup-assistant', guard, async () => evaluateSetup(await reports.setupCounts()));

  app.get('/productivity/whatsapp/status', guard, async () => whatsAppStatus(whatsAppConfigFromEnv(process.env)));

  app.post('/productivity/whatsapp/send', guard, async (req) => {
    const body = parse(whatsAppBody, req.body);
    const result = await sendWhatsAppTemplate(whatsAppConfigFromEnv(process.env), body.phone, body.parameters, body.message);
    return result.sent ? result : { ...result, manualLink: result.manualLink ?? whatsAppLink(body.phone, body.message) };
  });
}
