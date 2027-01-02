import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { forbiddenBecause, invalid } from '../../../shared/errors.js';
import { can } from '../../../domain/capabilities.js';
import { parse } from '../validation.js';
import { isValidIdempotencyKey } from '../../../domain/idempotency.js';
import { CSV_IMPORT_MAX_BYTES, USER_HEADERS } from '../../../domain/csv-import.js';
import { toXlsx } from '../../../application/productivity/tabular-export.js';

/** Base64 of the largest accepted file, so the JSON body cap matches the file cap. */
const FILE_BASE64_MAX = Math.ceil(CSV_IMPORT_MAX_BYTES / 3) * 4;

const body = z.union([
  z.object({
    kind: z.enum(['users', 'papers']),
    csv: z.string().min(1).max(CSV_IMPORT_MAX_BYTES),
    dryRun: z.boolean(),
  }).strict(),
  z.object({
    kind: z.enum(['users', 'papers']),
    xlsxBase64: z.string().min(1).max(FILE_BASE64_MAX),
    dryRun: z.boolean(),
  }).strict(),
  z.object({
    kind: z.enum(['users', 'papers']),
    pdfBase64: z.string().min(1).max(FILE_BASE64_MAX),
    dryRun: z.boolean(),
  }).strict(),
]);

/**
 * Spreadsheet/PDF import (#60): one endpoint, dry-run preview or
 * commit, mirroring the configuration import. The file is CSV text,
 * an .xlsx (first worksheet) or a text-layer PDF table, the binary
 * forms as base64; all land in the same validation and
 * per-line report. The gate is per kind inside the service (accounts
 * need a top approver; papers re-check the importer's own create
 * grants), so the route only authenticates. A commit may carry an
 * Idempotency-Key: paper rows replay under derived keys instead of
 * drafting twice.
 */
export function csvImportRoutes(app: FastifyInstance, s: Services): void {
  /**
   * The sheet an administrator downloads, fills and uploads back. Its columns are the importer's own
   * header names, in its own order, so the file it hands out is a file it accepts; the example row is
   * the shape of a correct row and nothing more.
   */
  app.get('/csv-import/users-template', { preHandler: authenticate(s) }, async (req, reply) => {
    if (!can(requirePrincipal(req), 'admin.userRoles')) throw forbiddenBecause('cannot_import_users', 'Importing accounts is not allowed for this account');
    const bytes = toXlsx({
      title: 'Register users',
      headers: [...USER_HEADERS],
      rows: [['hana@example.com', 'Hana Example', 'Accountant', 'en', 'BNF', 'Production']],
    });
    reply.header('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    reply.header('x-content-type-options', 'nosniff');
    reply.header('content-disposition', 'attachment; filename="users-template.xlsx"');
    return reply.send(bytes);
  });

  app.post('/csv-import', { preHandler: authenticate(s), bodyLimit: FILE_BASE64_MAX + 65_536 }, async (req) => {
    const input = parse(body, req.body);
    const rawKey = req.headers['idempotency-key'];
    if (rawKey !== undefined && (typeof rawKey !== 'string' || !isValidIdempotencyKey(rawKey))) {
      throw invalid('The Idempotency-Key header must be 1-255 printable characters with no spaces', { idempotencyKey: 'invalid' });
    }
    const key = input.dryRun ? undefined : rawKey;
    if ('csv' in input) {
      return s.csvImport.run(requirePrincipal(req), input.kind, input.csv, input.dryRun, key);
    }
    const field = 'pdfBase64' in input ? 'pdfBase64' : 'xlsxBase64';
    const encoded = 'pdfBase64' in input ? input.pdfBase64 : input.xlsxBase64;
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded.replace(/\s/g, ''))) {
      throw invalid('The import file is not valid base64', { [field]: 'invalid' });
    }
    const bytes = Buffer.from(encoded, 'base64');
    return field === 'pdfBase64'
      ? s.csvImport.runPdf(requirePrincipal(req), input.kind, bytes, input.dryRun, key)
      : s.csvImport.runXlsx(requirePrincipal(req), input.kind, bytes, input.dryRun, key);
  });
}
