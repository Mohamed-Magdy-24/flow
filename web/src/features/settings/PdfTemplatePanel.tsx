import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Input, Select, useToast } from '../../design-system/components';
import { api, fetchBlobUrl, uploadFile } from '../../shared/api/client';
import { useApiError } from '../../shared/hooks/useApiError';
import './PdfTemplatePanel.css';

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

interface TemplateState {
  fileName: string | null;
  fields: PdfField[];
  printOffsetX: number;
  printOffsetY: number;
  kind?: 'acroform' | 'flat' | 'scan';
  ocr?: boolean;
  pages?: { width: number; height: number }[];
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * The printed form behind this paper type. Upload it once - a PDF, a scan, or a photo of
 * the paper - and the system scans it: AcroForm widgets exactly, printed blanks by their
 * lines and labels, a scan/photo by OCR matching labels to empty boxes. Confirm each
 * proposed field on the page preview (drag it onto its blank), say which stage role signs
 * in each signature box, and set the printer calibration for inputs-only printing.
 */
export function PdfTemplatePanel({ typeId, stageRoles }: { typeId: string; stageRoles: string[] }) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const [fields, setFields] = useState<PdfField[]>([]);
  const [pages, setPages] = useState<{ width: number; height: number }[]>([]);
  const [offsetX, setOffsetX] = useState('0');
  const [offsetY, setOffsetY] = useState('0');
  const [scanKind, setScanKind] = useState<string | null>(null);
  const [ocr, setOcr] = useState(false);
  const [previewPage, setPreviewPage] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ index: number; mode: 'move' | 'resize'; startX: number; startY: number; norm: NonNullable<PdfField['norm']> } | null>(null);

  const existing = useQuery({
    queryKey: ['pdf-template', typeId],
    queryFn: () => api<TemplateState>(`/admin/document-types/${typeId}/pdf-template`),
  });
  useEffect(() => {
    if (!existing.data) return;
    setFields(existing.data.fields);
    setPages(existing.data.pages ?? []);
    setOffsetX(String(existing.data.printOffsetX));
    setOffsetY(String(existing.data.printOffsetY));
  }, [existing.data]);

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
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [hasTemplate, previewPage, typeId, scanKind]);

  const upload = useMutation({
    mutationFn: (file: File) => uploadFile<TemplateState & { kind: string }>(`/admin/document-types/${typeId}/pdf-template`, file),
    onSuccess: (data) => {
      setFields(data.fields);
      setPages(data.pages ?? []);
      setScanKind(data.kind);
      setOcr(Boolean(data.ocr));
      setPreviewPage(0);
      setSelected(null);
      toast('success', t('pdfForm.scanned', { count: data.fields.length }));
      void queryClient.invalidateQueries({ queryKey: ['pdf-template', typeId] });
    },
    onError: (err) => toast('error', apiError(err)),
  });

  const save = useMutation({
    mutationFn: () =>
      api(`/admin/document-types/${typeId}/pdf-template/map`, {
        method: 'PUT',
        body: { fields, printOffsetX: Number(offsetX) || 0, printOffsetY: Number(offsetY) || 0 },
      }),
    onSuccess: () => {
      toast('success', t('pdfForm.saved'));
      void queryClient.invalidateQueries();
    },
    onError: (err) => toast('error', apiError(err)),
  });

  const patch = (i: number, next: Partial<PdfField>) =>
    setFields((all) => all.map((f, k) => (k === i ? { ...f, ...next } : f)));

  /** The field's normalized rectangle, derived from points when the server sent none. */
  const normOf = (f: PdfField) => {
    if (f.norm) return f.norm;
    const page = pages[f.page];
    if (!page) return null;
    return {
      x: f.x / page.width,
      y: 1 - (f.y + f.height) / page.height,
      width: f.width / page.width,
      height: f.height / page.height,
    };
  };

  const patchNorm = (i: number, norm: NonNullable<PdfField['norm']>) => {
    const f = fields[i];
    const page = f ? pages[f.page] : undefined;
    if (!f || !page) return;
    patch(i, {
      norm,
      x: round2(norm.x * page.width),
      y: round2(page.height - (norm.y + norm.height) * page.height),
      width: round2(norm.width * page.width),
      height: round2(norm.height * page.height),
    });
  };

  const patchPoints = (i: number, key: 'x' | 'y' | 'width' | 'height', raw: string) => {
    const value = Number(raw);
    if (!Number.isFinite(value)) return;
    const f = fields[i];
    if (!f) return;
    const next = { ...f, [key]: value };
    const page = pages[f.page];
    if (page) {
      next.norm = {
        x: next.x / page.width,
        y: 1 - (next.y + next.height) / page.height,
        width: next.width / page.width,
        height: next.height / page.height,
      };
    }
    patch(i, next);
  };

  const onPointerDown = (i: number, mode: 'move' | 'resize') => (e: React.PointerEvent) => {
    const f = fields[i];
    const norm = f ? normOf(f) : null;
    if (!norm) return;
    e.preventDefault();
    e.stopPropagation();
    setSelected(i);
    dragRef.current = { index: i, mode, startX: e.clientX, startY: e.clientY, norm };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    const box = previewRef.current?.getBoundingClientRect();
    if (!drag || !box || box.width === 0 || box.height === 0) return;
    const dx = (e.clientX - drag.startX) / box.width;
    const dy = (e.clientY - drag.startY) / box.height;
    const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
    if (drag.mode === 'move') {
      patchNorm(drag.index, {
        ...drag.norm,
        x: clamp(drag.norm.x + dx, 0, 1 - drag.norm.width),
        y: clamp(drag.norm.y + dy, 0, 1 - drag.norm.height),
      });
    } else {
      patchNorm(drag.index, {
        ...drag.norm,
        width: clamp(drag.norm.width + dx, 0.01, 1 - drag.norm.x),
        height: clamp(drag.norm.height + dy, 0.008, 1 - drag.norm.y),
      });
    }
  };

  const pageCount = Math.max(pages.length, ...fields.map((f) => f.page + 1), 1);

  return (
    <Card>
      <h3 className="card__title">{t('pdfForm.title')}</h3>
      <p className="field__hint docedit__note">{t('pdfForm.hint')}</p>
      <div className="docedit__foot">
        <label className="field__hint">
          {existing.data?.fileName ?? t('pdfForm.noTemplate')}
          <input
            type="file"
            accept="application/pdf,image/png,image/jpeg"
            aria-label={t('pdfForm.upload')}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) upload.mutate(file);
            }}
          />
        </label>
      </div>
      {scanKind === 'scan' && fields.length === 0 && <p className="field__hint" role="status">{t('pdfForm.scanNote')}</p>}
      {ocr && fields.length > 0 && <p className="field__hint" role="status">{t('pdfForm.ocrNote')}</p>}
      {previewUrl && fields.length > 0 && (
        <>
          {pageCount > 1 && (
            <div className="pdftpl__pages">
              {Array.from({ length: pageCount }, (_, p) => (
                <Button key={p} variant={p === previewPage ? 'secondary' : 'ghost'} size="sm" onClick={() => setPreviewPage(p)}>
                  {t('pdfForm.page', { page: p + 1 })}
                </Button>
              ))}
            </div>
          )}
          <div
            className="pdftpl__preview"
            dir="ltr"
            ref={previewRef}
            onPointerMove={onPointerMove}
            onPointerUp={() => {
              dragRef.current = null;
            }}
          >
            <img src={previewUrl} alt={t('pdfForm.title')} draggable={false} />
            {fields.map((f, i) => {
              if (f.page !== previewPage) return null;
              const norm = normOf(f);
              if (!norm) return null;
              return (
                <div
                  key={`${f.key}-${i}`}
                  className={`pdftpl__rect${selected === i ? ' pdftpl__rect--selected' : ''}`}
                  style={{
                    left: `${norm.x * 100}%`,
                    top: `${norm.y * 100}%`,
                    width: `${norm.width * 100}%`,
                    height: `${norm.height * 100}%`,
                  }}
                  onPointerDown={onPointerDown(i, 'move')}
                  role="button"
                  aria-label={f.label || f.key}
                  tabIndex={0}
                  onFocus={() => setSelected(i)}
                >
                  <span className="pdftpl__rect-label">{f.label || f.key}</span>
                  <span className="pdftpl__handle" onPointerDown={onPointerDown(i, 'resize')} />
                </div>
              );
            })}
          </div>
          <p className="field__hint">{t('pdfForm.previewHint')}</p>
        </>
      )}
      {fields.length > 0 && (
        <>
          <ol className="docedit__list">
            {fields.map((f, i) => (
              <li key={`${f.key}-${i}`} className="docedit__row docedit__row--field" onClick={() => setSelected(i)}>
                <Input label={t('pdfForm.fieldLabel')} value={f.label} onChange={(e) => patch(i, { label: e.target.value })} maxLength={120} />
                <Select label={t('pdfForm.fieldKind')} value={f.kind} onChange={(e) => patch(i, { kind: e.target.value as PdfField['kind'] })}>
                  {(['text', 'number', 'date', 'checkbox', 'signature'] as const).map((kind) => (
                    <option key={kind} value={kind}>{t(`pdfForm.kind.${kind}`)}</option>
                  ))}
                </Select>
                {f.kind === 'signature' ? (
                  <Select label={t('pdfForm.signsAtStage')} value={f.roleCode ?? ''} onChange={(e) => patch(i, { roleCode: e.target.value || null })}>
                    <option value="">{t('pdfForm.chooseRole')}</option>
                    {stageRoles.map((role) => (
                      <option key={role} value={role}>{t(`roles.${role}`, { defaultValue: role })}</option>
                    ))}
                  </Select>
                ) : (
                  <span className="field__hint">{t('pdfForm.page', { page: f.page + 1 })}</span>
                )}
                {f.confidence !== undefined && (
                  <span className="pdftpl__confidence">{t('pdfForm.confidence', { percent: Math.round(f.confidence * 100) })}</span>
                )}
                <Input label={t('pdfForm.posX')} value={String(f.x)} onChange={(e) => patchPoints(i, 'x', e.target.value)} inputMode="decimal" />
                <Input label={t('pdfForm.posY')} value={String(f.y)} onChange={(e) => patchPoints(i, 'y', e.target.value)} inputMode="decimal" />
                <Input label={t('pdfForm.posWidth')} value={String(f.width)} onChange={(e) => patchPoints(i, 'width', e.target.value)} inputMode="decimal" />
                <Input label={t('pdfForm.posHeight')} value={String(f.height)} onChange={(e) => patchPoints(i, 'height', e.target.value)} inputMode="decimal" />
                <Button variant="ghost" size="sm" onClick={() => setFields((all) => all.filter((_, k) => k !== i))}>
                  {t('docadmin.remove')}
                </Button>
              </li>
            ))}
          </ol>
          <div className="docedit__row docedit__row--field">
            <Input label={t('pdfForm.offsetX')} value={offsetX} onChange={(e) => setOffsetX(e.target.value)} inputMode="decimal" />
            <Input label={t('pdfForm.offsetY')} value={offsetY} onChange={(e) => setOffsetY(e.target.value)} inputMode="decimal" />
          </div>
          <p className="field__hint">{t('pdfForm.offsetHint')}</p>
          <div className="docedit__foot">
            <Button loading={save.isPending} onClick={() => save.mutate()}>{t('pdfForm.saveMap')}</Button>
          </div>
        </>
      )}
    </Card>
  );
}
