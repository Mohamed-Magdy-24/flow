/**
 * What the ETA services need from outside: the API at the Tax Authority, and the signing bridge an
 * operator runs on the machine the company's token is plugged into.
 *
 * Both are ports, so the application layer holds no HTTP client and no transport detail, and the
 * tests can drive a real HTTP server instead of a mock of our own code.
 */

export type EtaEnvironment = 'preproduction' | 'production';

/** One document ETA accepted, mapped back to the ERP reference the submission carried. */
export interface EtaAcceptedDocument {
  internalId: string;
  uuid: string;
  longId: string;
}

/** One document ETA refused at submission, with ETA's own error code. */
export interface EtaRejectedDocument {
  internalId: string;
  code: string | null;
  message: string | null;
}

export interface EtaSubmitResult {
  /** The HTTP status ETA answered: 202 when the submission was accepted for processing. */
  httpStatus: number;
  submissionUuid: string | null;
  accepted: readonly EtaAcceptedDocument[];
  rejected: readonly EtaRejectedDocument[];
  /** ETA's correlation id, for a support ticket. */
  correlationId: string | null;
  /** A request-level error, when the call itself failed rather than a single document. */
  errorCode: string | null;
  errorMessage: string | null;
}

export interface EtaSubmitInput {
  environment: EtaEnvironment;
  clientId: string;
  clientSecret: string;
  /** The signed documents, exactly as ETA receives them. */
  documents: readonly unknown[];
}

export interface EtaApiPort {
  submit(input: EtaSubmitInput): Promise<EtaSubmitResult>;
}

export interface SigningRequest {
  /** Flow's own identifier for the document, so the operator can match a request to a paper. */
  internalUuid: string;
  /** SHA-256 of the canonical serialization: what the token signs. */
  canonicalHash: string;
  /** The document JSON without a signature, exactly the bytes the hash was taken from. */
  document: string;
  environment: EtaEnvironment;
}

export interface SigningResult {
  /** The CAdES-BES signature, base64, produced by the token. Flow stores it and never inspects it. */
  signature: string;
  /** The certificate the token used, when the bridge reports it, so an operator can see which one signed. */
  certificateThumbprint?: string;
}

export interface SigningBridgePort {
  /** True when a bridge is configured for this installation. */
  readonly configured: boolean;
  sign(request: SigningRequest): Promise<SigningResult>;
}

/** Raised when the bridge cannot sign: not configured, not running, or it answered with an error. */
export class SigningBridgeError extends Error {}
