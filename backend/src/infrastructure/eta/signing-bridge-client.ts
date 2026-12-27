import { SigningBridgeError, type SigningBridgePort, type SigningRequest, type SigningResult } from '../../application/eta-ports.js';
import { pinnedRequest } from '../../shared/pinned-outbound.js';
import { operatorDestination } from '../../domain/approved-destination.js';

/**
 * The Flow side of the signing bridge contract (docs/eta-signing-bridge.md).
 *
 * Flow posts the unsigned document to a bridge the operator runs on the machine that holds the
 * company's token. The bridge answers with the CAdES-BES signature, base64. Flow does not sign, does
 * not hold a key, and does not check that the signature is cryptographically valid: only ETA can
 * say that, and a signature Flow made up would pass here and fail there.
 *
 * The shared token is read from configuration and sent as a bearer token. It is never logged and
 * never included in an error message.
 */
export const SIGNING_BRIDGE_CONTRACT = 'flow.eta-signing.v1';

export interface SigningBridgeOptions {
  /** Where the bridge listens, e.g. http://127.0.0.1:8787. Empty means this installation has no bridge. */
  readonly url: string | null;
  /** The token the operator configured in the bridge; proves Flow is the caller. */
  readonly token: string | null;
  readonly timeoutMs?: number;
  readonly fetchImpl?: typeof fetch;
}

export class HttpSigningBridge implements SigningBridgePort {
  private readonly url: string | null;
  private readonly token: string | null;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch | undefined;

  constructor(options: SigningBridgeOptions) {
    this.url = options.url?.trim().replace(/\/+$/, '') || null;
    this.token = options.token?.trim() || null;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.fetchImpl = options.fetchImpl;
  }

  get configured(): boolean {
    return this.url !== null && this.token !== null;
  }

  async sign(request: SigningRequest): Promise<SigningResult> {
    if (!this.configured) {
      throw new SigningBridgeError('no signing bridge is configured on this installation');
    }
    let response: Response;
    try {
      // The bridge address is operator configuration; that is its approval,
      // and containment pins the call to that origin and path prefix.
      const pinned = await pinnedRequest(`${this.url}/sign`, {
        destination: operatorDestination(this.url as string),
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json', authorization: `Bearer ${this.token}` },
        body: JSON.stringify({
          contract: SIGNING_BRIDGE_CONTRACT,
          internalUuid: request.internalUuid,
          canonicalHash: request.canonicalHash,
          environment: request.environment,
          document: request.document,
        }),
        signal: AbortSignal.timeout(this.timeoutMs),
        ...(this.fetchImpl ? { fetchImpl: this.fetchImpl } : {}),
      });
      response = { ok: pinned.ok, status: pinned.status, headers: new Headers(pinned.headers), text: async () => pinned.text, json: async () => JSON.parse(pinned.text) as unknown } as Response;
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'the bridge did not answer';
      throw new SigningBridgeError(this.scrub(reason));
    }

    const text = await response.text();
    if (!response.ok) {
      throw new SigningBridgeError(this.scrub(`the bridge answered HTTP ${response.status}${text.length > 0 ? `: ${text.slice(0, 300)}` : ''}`));
    }

    let body: unknown;
    try {
      body = JSON.parse(text) as unknown;
    } catch {
      throw new SigningBridgeError('the bridge answered with something that is not JSON');
    }
    const parsed = body as { contract?: unknown; signature?: unknown; certificateThumbprint?: unknown };
    if (parsed.contract !== SIGNING_BRIDGE_CONTRACT) {
      throw new SigningBridgeError(`the bridge answered for contract ${String(parsed.contract ?? 'none')}, not ${SIGNING_BRIDGE_CONTRACT}`);
    }
    if (typeof parsed.signature !== 'string' || parsed.signature.trim().length === 0) {
      throw new SigningBridgeError('the bridge answered without a signature');
    }
    // A bridge may wrap a long signature for readability; the stored value is the base64 itself.
    const signature = parsed.signature.replace(/\s+/g, '');
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(signature)) {
      throw new SigningBridgeError('the bridge signature is not base64');
    }
    return {
      signature,
      ...(typeof parsed.certificateThumbprint === 'string' && parsed.certificateThumbprint.length > 0
        ? { certificateThumbprint: parsed.certificateThumbprint }
        : {}),
    };
  }

  /** The bridge token must not travel back out in an error message. */
  private scrub(text: string): string {
    const token = this.token;
    return token ? text.split(token).join('***') : text;
  }
}
