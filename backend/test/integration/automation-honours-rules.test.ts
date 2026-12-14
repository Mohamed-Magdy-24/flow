import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';
import type { AutomationEngine } from '../../src/application/automation-engine.js';

/**
 * The automation engine reads a paper through the acting account's own rules. The proof is a rule
 * that hides the amount, an automation body that asks for it, and the call that leaves the building:
 * the number must not be in what was sent, and it must not be there as an empty field either.
 */
let h: Harness;
let cfo = '';
let employee = '';

interface Receiver {
  port: number;
  requests: { headers: IncomingHttpHeaders; body: string }[];
  close: () => Promise<void>;
}

async function receiver(): Promise<Receiver> {
  const requests: { headers: IncomingHttpHeaders; body: string }[] = [];
  const server: Server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += String(chunk)));
    req.on('end', () => {
      requests.push({ headers: req.headers, body });
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{"ok":true}');
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  return {
    port,
    requests,
    close: () => new Promise<void>((resolve) => { server.closeAllConnections(); server.close(() => resolve()); }),
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function pumpUntil(engine: AutomationEngine, check: () => Promise<boolean>, rounds = 80, gap = 60): Promise<void> {
  for (let i = 0; i < rounds; i += 1) {
    await engine.tick();
    if (await check()) return;
    await sleep(gap);
  }
  const runs = await h.pool.query('SELECT id, status, reason_code, error FROM automation_runs ORDER BY created_at DESC LIMIT 3');
  const steps = await h.pool.query('SELECT node_id, status, reason_code, error FROM automation_steps ORDER BY created_at DESC LIMIT 4');
  throw new Error(`the engine did not reach the expected state: ${JSON.stringify({ runs: runs.rows, steps: steps.rows })}`);
}

const runsFor = async (workflowId: string) =>
  (await h.pool.query<{ id: string; status: string; reason_code: string | null }>(
    'SELECT id, status, reason_code FROM automation_runs WHERE workflow_id = $1 ORDER BY created_at DESC',
    [workflowId],
  )).rows;

const attemptsOfLatestRun = async (workflowId: string) =>
  (await h.pool.query<{ request: unknown; response_status: number | null; dropped_fields: string[] }>(
    `SELECT a.request, a.response_status, a.dropped_fields FROM automation_step_attempts a
       JOIN automation_steps s ON s.id = a.step_id
       JOIN automation_runs r ON r.id = s.run_id
      WHERE r.workflow_id = $1 ORDER BY a.started_at DESC`,
    [workflowId],
  )).rows;

beforeAll(async () => {
  h = await startHarness({ AUTOMATION_RETRY_BASE_MS: '40', AUTOMATION_RETRY_MAX_MS: '120', AUTOMATION_MAX_ATTEMPTS: '2' });
  cfo = await h.login('cfo');
  employee = await h.login('employee');
}, 240_000);

afterAll(async () => {
  await h?.stop();
});

const node = (id: string, kind: string, config: Record<string, unknown>) => ({ id, kind, labelEn: id, labelAr: id, x: 0, y: 0, config });

describe('an automation reads a paper through the acting account rules', () => {
  it('leaves the amount out of the body it sends once a rule hides it', async () => {
    const endpoint = await receiver();
    try {
      // One workflow: a paper is created, its amount goes out to an endpoint.
      const created = await h.call('POST', '/automation/workflows', {
        token: cfo,
        body: { nameEn: 'Send the amount', nameAr: 'أرسل المبلغ', ownerUserId: h.ids['cfo'], actingUserId: h.ids['cfo'] },
      });
      expect(created.status, JSON.stringify(created.body)).toBe(201);
      const workflowId = created.body.id as string;
      const saved = await h.call('PUT', `/automation/workflows/${workflowId}/definition`, {
        token: cfo,
        body: {
          definition: {
            version: 1,
            nodes: [
              node('t', 'trigger', { type: 'paper_created', typeCodes: ['CDV'] }),
              node('w', 'action', { action: 'webhook', url: `http://127.0.0.1:${endpoint.port}/amount`, method: 'POST', headers: {}, body: '{"paper":"{{paper.number}}","amount":"{{paper.amount}}","payee":"{{paper.field.payee}}"}' }),
              node('n', 'action', { action: 'notify', audience: 'owner', subjectEn: 'Voucher {{paper.number}}', subjectAr: 'إذن {{paper.number}}', bodyEn: 'Amount: {{paper.amount}}', bodyAr: 'المبلغ: {{paper.amount}}' }),
              node('e', 'end', {}),
            ],
            edges: [{ from: 't', to: 'w', when: null }, { from: 'w', to: 'n', when: null }, { from: 'n', to: 'e', when: null }],
          },
        },
      });
      expect(saved.status, JSON.stringify(saved.body)).toBe(200);
      const published = await h.call('POST', `/automation/workflows/${workflowId}/publish`, { token: cfo, body: {} });
      expect(published.status, JSON.stringify(published.body)).toBe(200);

      // Nothing hidden yet: the amount leaves, which is what makes the second half mean something.
      const first = await h.call('POST', '/documents', {
        token: employee,
        body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Before the rule', amount: '4300.00', currency: 'EGP', payload: { payee: 'Nile Steel', paymentMethod: 'cash', purpose: 'rule proof' } },
      });
      expect(first.status, JSON.stringify(first.body)).toBe(201);
      await pumpUntil(h.services.automationEngine, async () => endpoint.requests.length >= 1);
      expect(endpoint.requests[0]!.body).toContain('4300.00');

      // The rule: the amount is hidden from the account the workflow acts as.
      const rule = await h.call('POST', '/rules', {
        token: cfo,
        body: {
          subject: { kind: 'person', userId: h.ids['cfo'] },
          action: 'documents.viewAmount',
          resource: { kind: 'global' },
          effect: 'deny',
          note: 'costs stay closed to this account',
        },
      });
      expect(rule.status, JSON.stringify(rule.body)).toBe(201);

      const before = endpoint.requests.length;
      const second = await h.call('POST', '/documents', {
        token: employee,
        body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'After the rule', amount: '9999.00', currency: 'EGP', payload: { payee: 'Delta Cement', paymentMethod: 'cash', purpose: 'rule proof' } },
      });
      expect(second.status, JSON.stringify(second.body)).toBe(201);
      await pumpUntil(h.services.automationEngine, async () => endpoint.requests.length > before);

      const sent = endpoint.requests[endpoint.requests.length - 1]!.body;
      // The amount is not in the body, and it is not there as an empty field pretending to be one:
      // the key is gone, not blanked. The payee, which no rule hides, is still carried.
      expect(sent).not.toContain('9999.00');
      expect(JSON.parse(sent)).toEqual({ payee: 'Delta Cement' });

      // The run itself succeeded: the step was not skipped, it simply carried what it may carry.
      await pumpUntil(h.services.automationEngine, async () => ['succeeded', 'failed'].includes((await runsFor(workflowId))[0]?.status ?? ''));
      const runs = await runsFor(workflowId);
      expect(runs[0]!.status).toBe('succeeded');

      // And the same value is still absent from what the engine recorded it sent.
      const attempts = await attemptsOfLatestRun(workflowId);
      expect(JSON.stringify(attempts[0]!.request)).not.toContain('9999.00');
      // The record names what the body left out, so a smaller body is visible rather than silent.
      // The paper's number is in that list too: this paper is still a draft and has none yet.
      expect(attempts[0]!.dropped_fields).toContain('amount');
      expect(attempts[0]!.dropped_fields).not.toContain('payee');
      // Before the rule the same step dropped no amount, only the draft's missing number.
      expect(attempts[attempts.length - 1]!.dropped_fields).not.toContain('amount');

      // The notification says the amount is not shared instead of leaving a gap, and the notify step
      // names the field it had to withhold, in the same list the outbound body uses.
      const notice = await h.pool.query<{ payload: { bodyEn: string; bodyAr: string } }>(
        `SELECT payload FROM notifications WHERE event = 'automation_notify' ORDER BY created_at DESC LIMIT 1`,
      );
      expect(notice.rows.length).toBe(1);
      expect(notice.rows[0]!.payload.bodyEn).toBe('Amount: not shared');
      expect(notice.rows[0]!.payload.bodyAr).toBe('المبلغ: غير متاح');
      expect(notice.rows[0]!.payload.bodyEn).not.toContain('9999.00');
      const notifyStep = await h.pool.query<{ dropped_fields: string[] }>(
        `SELECT a.dropped_fields FROM automation_step_attempts a
           JOIN automation_steps s ON s.id = a.step_id
           JOIN automation_runs r ON r.id = s.run_id
          WHERE r.workflow_id = $1 AND s.node_id = 'n' ORDER BY a.started_at DESC LIMIT 1`,
        [workflowId],
      );
      expect(notifyStep.rows[0]!.dropped_fields).toContain('amount');
    } finally {
      await endpoint.close();
    }
  }, 120_000);
});
