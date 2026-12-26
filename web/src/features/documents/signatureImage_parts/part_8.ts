import { SignatureExtractionErrorCode } from './part_7';

export class SignatureExtractionError extends Error {
  readonly code: SignatureExtractionErrorCode;

  constructor(code: SignatureExtractionErrorCode) {
    super(code);
    this.name = 'SignatureExtractionError';
    this.code = code;
  }
}
