import { SignatureValue } from './SignatureValue';
export interface ExtractedSignature extends SignatureValue {
  mime: 'image/png';
  width: number;
  height: number;
  bytes: number;
}
