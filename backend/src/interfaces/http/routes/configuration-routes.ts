import { PrivilegeOutcomeStatus } from '../../../application/privilege-outcome.js';
import type { FastifyInstance } from 'fastify';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticateWith } from '../auth-hooks.js';
import { invalid } from '../../../shared/errors.js';
import { parse } from '../validation.js';
import { importRequest } from '../../../application/configuration-import-service.js';

/** Largest configuration file one import accepts. A file of every setting in a large installation is far below this. */
const CONFIG_IMPORT_MAX_BYTES = 8_388_608;

const fileNameForToday = (): string => `flow-configuration-${new Date().toISOString().slice(0, 10)}.json`;

export function configurationRoutes(app: FastifyInstance, s: Services): void {
  // The whole configuration as one file. It is built from the database on every call, so it can never
  // be a remembered copy, and the checksum header is the SHA-256 of exactly these bytes.
  app.get('/configuration/export', { preHandler: authenticateWith(s, 'admin.configTransfer') }, async (req, reply) => {
    const exported = await s.configExport.export(requirePrincipal(req));
    reply.header('content-type', 'application/json; charset=utf-8');
    reply.header('content-disposition', `attachment; filename*=UTF-8''${encodeURIComponent(fileNameForToday())}`);
    reply.header('x-content-sha256', exported.checksum);
    reply.header('cache-control', 'no-store');
    return reply.send(exported.json);
  });

  // Reading a file back. dryRun does the whole import and rolls it back, so the preview is the change
  // set itself rather than a guess at it.
  app.post('/configuration/import', { preHandler: authenticateWith(s, 'admin.configTransfer'), bodyLimit: CONFIG_IMPORT_MAX_BYTES }, async (req, reply) => {
    const { file, dryRun } = parse(importRequest, req.body);
    const principal = requirePrincipal(req);
    try {
      const report = dryRun ? await s.configImport.preview(principal, file) : await s.configImport.apply(principal, file);
      // Maker-checker: an expanding import waits whole for a checker (202).
      return reply.status(report.status === PrivilegeOutcomeStatus.Pending ? 202 : 200).send(report);
    } catch (e) {
      // A rule the database refuses (a create grant with no type, a capability with no rules) is a
      // statement about the file, so the person is told what is wrong with it instead of getting a 500.
      // Postgres raises those as P0001 from the gate triggers, with a sentence written for a person.
      const code = (e as { code?: string }).code;
      if (code === 'P0001') throw invalid((e as Error).message);
      throw e;
    }
  });

  app.get('/configuration/transfers', { preHandler: authenticateWith(s, 'admin.configTransfer') }, async (req) => ({
    items: await s.configHistory.list(requirePrincipal(req)),
  }));
}
