import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Input, Select, useToast } from '../../../design-system/components';
import { api, fetchBlobUrl, uploadFile } from '../../../shared/api/client';
import { useApiError } from '../../../shared/hooks/useApiError';
import '.././PdfTemplatePanel.css';

export interface PdfField {
  key: string;
  label: string;
  kind: 'text' | 'number' | 'date' | 'checkbox' | 'signature';
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  source: 'acroform' | 'line' | 'box' | 'checkbox' | 'ocr';
  /** OCR proposals: how sure the scan reading is, 0..1. */
  confidence?: number;
  /** Rectangle normalized to the page (0..1, origin top-left), for the preview overlay. */
  norm?: { x: number; y: number; width: number; height: number };
  roleCode?: string | null;
  acroName?: string;
}
