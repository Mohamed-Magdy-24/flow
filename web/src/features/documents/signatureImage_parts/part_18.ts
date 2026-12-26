import { SignatureValue } from './part_0';

export interface ExtractedSignature extends SignatureValue {
  mime: 'image/png';
  width: number;
  height: number;
  bytes: number;
}
