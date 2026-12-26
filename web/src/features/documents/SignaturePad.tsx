import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../design-system/components';
import {
  DEFAULT_SIGNATURE_MAX_BYTES,
  SignatureExtractionError,
  dataUrlByteLength,
  extractSignatureFromFile,
  type SignatureValue,
} from './signatureImage';
import './SignaturePad.css';
export type { SignatureValue } from './signatureImage';
export { DEFAULT_SIGNATURE_MAX_BYTES } from './signatureImage';
export { CANVAS_WIDTH } from './SignaturePad_parts/part_0';
export { CANVAS_HEIGHT } from './SignaturePad_parts/part_1';
export { MIN_STROKE_DISTANCE } from './SignaturePad_parts/part_2';
export { SignaturePad } from './SignaturePad_parts/part_3';
