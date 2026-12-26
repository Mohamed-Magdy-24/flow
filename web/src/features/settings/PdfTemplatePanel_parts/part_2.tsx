import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Input, Select, useToast } from '../../../design-system/components';
import { api, fetchBlobUrl, uploadFile } from '../../../shared/api/client';
import { useApiError } from '../../../shared/hooks/useApiError';
import '.././PdfTemplatePanel.css';

export const round2 = (n: number) => Math.round(n * 100) / 100;
