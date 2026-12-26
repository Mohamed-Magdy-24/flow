import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Input, Select, useToast } from '../../../design-system/components';
import { api, fetchBlobUrl, uploadFile } from '../../../shared/api/client';
import { useApiError } from '../../../shared/hooks/useApiError';
import '.././PdfTemplatePanel.css';
import { PdfField } from './part_0';

export interface TemplateState {
  fileName: string | null;
  fields: PdfField[];
  printOffsetX: number;
  printOffsetY: number;
  kind?: 'acroform' | 'flat' | 'scan';
  ocr?: boolean;
  pages?: { width: number; height: number }[];
}
