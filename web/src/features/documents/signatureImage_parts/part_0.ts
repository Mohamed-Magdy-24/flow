
export interface SignatureValue {
  /** Always PNG: drawn, or extracted from a photograph that is never stored. */
  mime: 'image/png';
  /** Base64 image data, with or without the data: prefix. */
  data: string;
}
