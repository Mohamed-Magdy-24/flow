import type { IntegrationTransport } from '../../application/ports.js';
import { pinnedRequest } from '../../shared/pinned-outbound.js';
import type { IntegrationSecret } from '../security/integration-secret.js';

/**
 * The outbound HTTP attempt behind the IntegrationTransport port: one call with the sealed
 * secret opened on the server; the secret never leaves this class.
 */
export class HttpIntegrationTransport implements IntegrationTransport {
  constructor(
    private readonly secrets: IntegrationSecret,
    private readonly fetchImpl?: typeof fetch,
  ) {}

  async attempt(input: {
    url: string;
    destination: import('../../domain/approved-destination.js').ApprovedDestination;
    method: string;
    headers: {[key: string]: string};
    timeoutMs: number;
    secretCipher: string | null;
    body: unknown;
  }): Promise<{ ok: boolean; status: number | null; text: string; latencyMs: number; error: string | null }> {
    const started = Date.now();
    try {
      const headers: {[key: string]: string} = { 'content-type': 'application/json', ...input.headers };
      const secret = this.secrets.open(input.secretCipher);
      if (secret) headers.authorization = `Bearer ${secret}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), input.timeoutMs);
      // Pinned to the approved destination: containment and DNS are judged
      // per hop, a metadata address is refused however the name resolves,
      // and the socket dials only a judged address.
      const res = await pinnedRequest(input.url, { destination: input.destination, method: input.method, headers, body: JSON.stringify(input.body ?? {}), signal: controller.signal, ...(this.fetchImpl ? { fetchImpl: this.fetchImpl } : {}) }).finally(() => clearTimeout(timer));
      const text = res.text;
      if (res.ok) return { ok: true, status: res.status, text, latencyMs: Date.now() - started, error: null };
      return { ok: false, status: res.status, text, latencyMs: Date.now() - started, error: `HTTP ${res.status}: ${text.slice(0, 300)}` };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, status: null, text: '', latencyMs: Date.now() - started, error: message };
    }
  }
}
