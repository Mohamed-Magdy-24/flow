import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import { EtaApiClient, ETA_ENDPOINTS } from '../../src/infrastructure/eta/eta-api-client.js';

interface Recorded {
  method: string;
  path: string;
  headers: IncomingMessage['headers'];
  body: string;
}

function start(handler: (req: Recorded, res: ServerResponse) => void): Promise<{ server: Server; base: string; seen: Recorded[] }> {
  const seen: Recorded[] = [];
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      const recorded: Recorded = { method: req.method ?? '', path: req.url ?? '', headers: req.headers, body };
      seen.push(recorded);
      handler(recorded, res);
    });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      resolve({ server, base: `http://127.0.0.1:${port}`, seen });
    });
  });
}

const close = (server: Server) => new Promise<void>((resolve) => server.close(() => resolve()));

const tokenAnswer = (res: ServerResponse) => {
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ access_token: 'token-from-eta', token_type: 'Bearer', expires_in: 3600 }));
};

const accepted = (res: ServerResponse) => {
  res.writeHead(202, { 'content-type': 'application/json', correlationid: 'corr-1' });
  res.end(
    JSON.stringify({
      submissionUUID: 'SUB123',
      acceptedDocuments: [{ internalId: 'PR-1', uuid: 'UUID1', longId: 'LONG1' }],
      rejectedDocuments: [],
    }),
  );
};

const servers: Server[] = [];
afterEach(async () => {
  while (servers.length > 0) await close(servers.pop() as Server);
});

describe('the ETA submission client', () => {
  it('signs in with client credentials, then submits the signed document', async () => {
    const eta = await start((req, res) => {
      if (req.path === '/connect/token') return tokenAnswer(res);
      return accepted(res);
    });
    servers.push(eta.server);

    const client = new EtaApiClient({ endpoints: { preproduction: { identityBaseUrl: eta.base, apiBaseUrl: eta.base }, production: ETA_ENDPOINTS.production } });
    const result = await client.submit({
      environment: 'preproduction',
      clientId: 'client-1',
      clientSecret: 'secret-1',
      documents: [{ documentType: 'I', internalID: 'PR-1' }],
    });

    const login = eta.seen[0];
    expect(login?.path).toBe('/connect/token');
    const form = new URLSearchParams(login?.body ?? '');
    expect(form.get('grant_type')).toBe('client_credentials');
    expect(form.get('client_id')).toBe('client-1');
    expect(form.get('scope')).toBe('InvoicingAPI');
    expect(login?.headers.authorization).toMatch(/^Basic /);

    const submit = eta.seen[1];
    expect(submit?.method).toBe('POST');
    expect(submit?.path).toBe('/api/v1/documentsubmissions');
    expect(submit?.headers.authorization).toBe('Bearer token-from-eta');
    expect(JSON.parse(submit?.body ?? '{}')).toEqual({ documents: [{ documentType: 'I', internalID: 'PR-1' }] });

    expect(result.httpStatus).toBe(202);
    expect(result.submissionUuid).toBe('SUB123');
    expect(result.accepted).toEqual([{ internalId: 'PR-1', uuid: 'UUID1', longId: 'LONG1' }]);
    expect(result.correlationId).toBe('corr-1');
  });

  it('keeps the token instead of asking for a new one on every call', async () => {
    const eta = await start((req, res) => (req.path === '/connect/token' ? tokenAnswer(res) : accepted(res)));
    servers.push(eta.server);
    const client = new EtaApiClient({ endpoints: { preproduction: { identityBaseUrl: eta.base, apiBaseUrl: eta.base }, production: ETA_ENDPOINTS.production } });

    await client.submit({ environment: 'preproduction', clientId: 'client-1', clientSecret: 'secret-1', documents: [{}] });
    await client.submit({ environment: 'preproduction', clientId: 'client-1', clientSecret: 'secret-1', documents: [{}] });

    expect(eta.seen.filter((r) => r.path === '/connect/token')).toHaveLength(1);
    expect(eta.seen.filter((r) => r.path === '/api/v1/documentsubmissions')).toHaveLength(2);
  });

  it('goes to the preproduction host or the production host because of configuration alone', async () => {
    const preprod = await start((req, res) => (req.path === '/connect/token' ? tokenAnswer(res) : accepted(res)));
    const prod = await start((req, res) => (req.path === '/connect/token' ? tokenAnswer(res) : accepted(res)));
    servers.push(preprod.server, prod.server);

    const client = new EtaApiClient({
      endpoints: {
        preproduction: { identityBaseUrl: preprod.base, apiBaseUrl: preprod.base },
        production: { identityBaseUrl: prod.base, apiBaseUrl: prod.base },
      },
    });
    await client.submit({ environment: 'preproduction', clientId: 'c', clientSecret: 's', documents: [{}] });
    await client.submit({ environment: 'production', clientId: 'c', clientSecret: 's', documents: [{}] });

    expect(preprod.seen.map((r) => r.path)).toEqual(['/connect/token', '/api/v1/documentsubmissions']);
    expect(prod.seen.map((r) => r.path)).toEqual(['/connect/token', '/api/v1/documentsubmissions']);
  });

  it('reports a duplicate submission the way ETA documents it, without the secret', async () => {
    const eta = await start((req, res) => {
      if (req.path === '/connect/token') return tokenAnswer(res);
      res.writeHead(422, { 'content-type': 'application/json', correlationid: 'corr-9' });
      res.end(JSON.stringify({ error: { code: 'DuplicateSubmission', message: 'identical submission, secret-1 rejected' } }));
    });
    servers.push(eta.server);

    const client = new EtaApiClient({ endpoints: { preproduction: { identityBaseUrl: eta.base, apiBaseUrl: eta.base }, production: ETA_ENDPOINTS.production } });
    const result = await client.submit({ environment: 'preproduction', clientId: 'client-1', clientSecret: 'secret-1', documents: [{}] });

    expect(result.httpStatus).toBe(422);
    expect(result.errorCode).toBe('DuplicateSubmission');
    expect(result.errorMessage).toContain('***');
    expect(result.errorMessage).not.toContain('secret-1');
  });

  it('reports a refused sign-in without saying which secret was refused', async () => {
    const eta = await start((_req, res) => {
      res.writeHead(401, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: { code: 'invalid_client', message: 'bad client secret-1' } }));
    });
    servers.push(eta.server);

    const client = new EtaApiClient({ endpoints: { preproduction: { identityBaseUrl: eta.base, apiBaseUrl: eta.base }, production: ETA_ENDPOINTS.production } });
    await expect(client.submit({ environment: 'preproduction', clientId: 'client-1', clientSecret: 'secret-1', documents: [{}] })).rejects.toThrow(
      /HTTP 401 \(invalid_client\)/,
    );
    await expect(client.submit({ environment: 'preproduction', clientId: 'client-1', clientSecret: 'secret-1', documents: [{}] })).rejects.not.toThrow(/secret-1/);
  });

  it('treats a 200 that carries no submission as a failure, not as an acceptance', async () => {
    const { server, base } = await start((req, res) => {
      if (req.path === '/connect/token') return tokenAnswer(res);
      // A proxy or a wrong host answering: HTTP 200 and a page instead of a submission.
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end('<html><body>Service temporarily unavailable</body></html>');
    });
    try {
      const client = new EtaApiClient({ endpoints: { preproduction: { identityBaseUrl: base, apiBaseUrl: base }, production: ETA_ENDPOINTS.production } });
      const result = await client.submit({ environment: 'preproduction', clientId: 'client-1', clientSecret: 'secret-1', documents: [{}] });
      expect(result.httpStatus).toBe(200);
      expect(result.submissionUuid).toBeNull();
      expect(result.accepted).toHaveLength(0);
      expect(result.errorCode).toBe('unreadable-response');
      expect(String(result.errorMessage)).toMatch(/no submission/i);
      expect(String(result.errorMessage)).not.toContain('secret-1');
    } finally {
      await close(server);
    }
  });

  it('says what happened when a refusal carries no readable error', async () => {
    const { server, base } = await start((req, res) => {
      if (req.path === '/connect/token') return tokenAnswer(res);
      res.writeHead(502, { 'content-type': 'text/html' });
      res.end('<html><body>Bad gateway</body></html>');
    });
    try {
      const client = new EtaApiClient({ endpoints: { preproduction: { identityBaseUrl: base, apiBaseUrl: base }, production: ETA_ENDPOINTS.production } });
      const result = await client.submit({ environment: 'preproduction', clientId: 'client-1', clientSecret: 'secret-1', documents: [{}] });
      expect(result.httpStatus).toBe(502);
      expect(result.errorCode).toBeNull();
      expect(String(result.errorMessage)).toMatch(/HTTP 502 with no readable error/i);
      expect(String(result.errorMessage)).not.toContain('secret-1');
    } finally {
      await close(server);
    }
  });

  it('reports a network failure as a failure, not as an accepted document', async () => {
    const client = new EtaApiClient({
      endpoints: { preproduction: { identityBaseUrl: 'http://127.0.0.1:9', apiBaseUrl: 'http://127.0.0.1:9' }, production: ETA_ENDPOINTS.production },
      timeoutMs: 2000,
    });
    await expect(client.submit({ environment: 'preproduction', clientId: 'c', clientSecret: 's', documents: [{}] })).rejects.toThrow();
  });
});
