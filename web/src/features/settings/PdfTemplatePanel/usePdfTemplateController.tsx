import { useEffect, useRef } from 'react';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../../design-system/components';
import { api, fetchBlobUrl, uploadFile } from '../../../shared/api/client';
import { useApiError } from '../../../shared/hooks/useApiError';
import { PdfField } from './PdfField';
import { TemplateState } from './TemplateState';

interface PdfTemplateView {
  fields: PdfField[]; pages: { width: number; height: number }[];
  offsetX: string; offsetY: string; scanKind: string | null; ocr: boolean;
  previewPage: number; previewUrl: string | null; selected: number | null;
}

export function usePdfTemplateController(typeId: string) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const { state, patch, setter } = useViewModelState<PdfTemplateView>(() => ({
    fields: [], pages: [], offsetX: '0', offsetY: '0', scanKind: null, ocr: false,
    previewPage: 0, previewUrl: null, selected: null,
  }));
  const { fields, pages, offsetX, offsetY, scanKind, ocr, previewPage, previewUrl, selected } = state;
  const setFields = setter('fields'); const setPages = setter('pages');
  const setOffsetX = setter('offsetX'); const setOffsetY = setter('offsetY');
  const setScanKind = setter('scanKind'); const setOcr = setter('ocr');
  const setPreviewPage = setter('previewPage'); const setPreviewUrl = setter('previewUrl');
  const setSelected = setter('selected');
  const previewRef = useRef<HTMLDivElement>(null);
  const existing = useQuery({
    queryKey: ['pdf-template', typeId],
    queryFn: () => api<TemplateState>(`/admin/document-types/${typeId}/pdf-template`),
  });
  useEffect(() => {
    if (!existing.data) return;
    patch({
      fields: existing.data.fields, pages: existing.data.pages ?? [],
      offsetX: String(existing.data.printOffsetX), offsetY: String(existing.data.printOffsetY),
    });
  }, [existing.data, patch]);
  const hasTemplate = Boolean(existing.data?.fileName) || scanKind !== null;
  useEffect(() => {
    if (!hasTemplate) return;
    let live = true;
    let url: string | null = null;
    void fetchBlobUrl(`/admin/document-types/${typeId}/pdf-template/page/${previewPage}`).then((next) => {
      url = next;
      if (live) setPreviewUrl(next);
      else if (next) URL.revokeObjectURL(next);
    });
    return () => { live = false; if (url) URL.revokeObjectURL(url); };
  }, [hasTemplate, previewPage, typeId, scanKind, setPreviewUrl]);
  const upload = useMutation({
    mutationFn: (file: File) => uploadFile<TemplateState & { kind: string }>(`/admin/document-types/${typeId}/pdf-template`, file),
    onSuccess: (data) => {
      setFields(data.fields); setPages(data.pages ?? []); setScanKind(data.kind);
      setOcr(Boolean(data.ocr)); setPreviewPage(0); setSelected(null);
      toast('success', t('pdfForm.scanned', { count: data.fields.length }));
      void queryClient.invalidateQueries({ queryKey: ['pdf-template', typeId] });
    },
    onError: (err) => toast('error', apiError(err)),
  });
  const save = useMutation({
    mutationFn: () => api(`/admin/document-types/${typeId}/pdf-template/map`, {
      method: 'PUT',
      body: { fields, printOffsetX: Number(offsetX) || 0, printOffsetY: Number(offsetY) || 0 },
    }),
    onSuccess: () => { toast('success', t('pdfForm.saved')); void queryClient.invalidateQueries(); },
    onError: (err) => toast('error', apiError(err)),
  });
  return { t, existing, fields, setFields, pages, offsetX, setOffsetX, offsetY, setOffsetY,
    scanKind, ocr, previewPage, setPreviewPage, previewUrl, selected, setSelected, previewRef, upload, save };
}

export function pdfFieldNorm(f: PdfField, pages: { width: number; height: number }[]) {
  if (f.norm) return f.norm;
  const page = pages[f.page];
  if (!page) return null;
  return { x: f.x / page.width, y: 1 - (f.y + f.height) / page.height, width: f.width / page.width, height: f.height / page.height };
}
