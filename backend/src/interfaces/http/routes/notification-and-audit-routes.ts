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
import { toCsv, toPdf, toXlsx, type TableData } from '../../../application/productivity/tabular-export.js';

const actBody = z.object({
  action: z.enum(['approve', 'return']),
  version: z.number().int().min(1),
  comment: z.string().max(1000).optional(),
}).strict();
const idParam = z.object({ id: z.string().uuid() });
const formatQuery = z.object({ format: z.enum(['csv', 'xlsx', 'pdf', 'json']).default('csv') }).strict();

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

export function notificationAndAuditRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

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

}
