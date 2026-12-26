import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../design-system/components';
import {
  DEFAULT_SIGNATURE_MAX_BYTES,
  SignatureExtractionError,
  dataUrlByteLength,
  extractSignatureFromFile,
  type SignatureValue,
} from '.././signatureImage';
import '.././SignaturePad.css';

export const MIN_STROKE_DISTANCE = 8;
