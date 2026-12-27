import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../design-system/components';
import { PdfField } from './PdfField';
import { pdfFieldNorm } from './usePdfTemplateController';

export function PdfTemplatePreview({
  fields, pages, previewUrl, previewPage, selected, previewRef, setPreviewPage, setSelected, patchNorm,
}: {
  fields: PdfField[];
  pages: { width: number; height: number }[];
  previewUrl: string | null;
  previewPage: number;
  selected: number | null;
  previewRef: React.RefObject<HTMLDivElement>;
  setPreviewPage: (page: number) => void;
  setSelected: (index: number | null) => void;
  patchNorm: (index: number, norm: NonNullable<PdfField['norm']>) => void;
}) {
  const { t } = useTranslation();
  const pageCount = Math.max(pages.length, ...fields.map((f) => f.page + 1), 1);
  const dragRef = useRef<{ index: number; mode: 'move' | 'resize'; startX: number; startY: number; norm: NonNullable<PdfField['norm']> } | null>(null);
  const onPointerDown = (i: number, mode: 'move' | 'resize') => (e: React.PointerEvent) => {
    const norm = pdfFieldNorm(fields[i]!, pages);
    if (!norm) return;
    e.preventDefault(); e.stopPropagation(); setSelected(i);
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
      patchNorm(drag.index, { ...drag.norm, x: clamp(drag.norm.x + dx, 0, 1 - drag.norm.width), y: clamp(drag.norm.y + dy, 0, 1 - drag.norm.height) });
    } else {
      patchNorm(drag.index, { ...drag.norm, width: clamp(drag.norm.width + dx, 0.01, 1 - drag.norm.x), height: clamp(drag.norm.height + dy, 0.008, 1 - drag.norm.y) });
    }
  };
  if (!previewUrl || fields.length === 0) return null;
  return (
    <>
      {pageCount > 1 && <div className="pdftpl__pages">
        {Array.from({ length: pageCount }, (_, p) => <Button key={p} variant={p === previewPage ? 'secondary' : 'ghost'} size="sm" onClick={() => setPreviewPage(p)}>{t('pdfForm.page', { page: p + 1 })}</Button>)}
      </div>}
      <div className="pdftpl__preview" dir="ltr" ref={previewRef} onPointerMove={onPointerMove} onPointerUp={() => { dragRef.current = null; }}>
        <img src={previewUrl} alt={t('pdfForm.title')} draggable={false} />
        {fields.map((f, i) => {
          if (f.page !== previewPage) return null;
          const norm = pdfFieldNorm(f, pages);
          if (!norm) return null;
          return (
            <div key={`${f.key}-${i}`} className={`pdftpl__rect${selected === i ? ' pdftpl__rect--selected' : ''}`}
              style={{ left: `${norm.x * 100}%`, top: `${norm.y * 100}%`, width: `${norm.width * 100}%`, height: `${norm.height * 100}%` }}
              onPointerDown={onPointerDown(i, 'move')} role="button" aria-label={f.label || f.key} tabIndex={0} onFocus={() => setSelected(i)}>
              <span className="pdftpl__rect-label">{f.label || f.key}</span>
              <span className="pdftpl__handle" onPointerDown={onPointerDown(i, 'resize')} />
            </div>
          );
        })}
      </div>
      <p className="field__hint">{t('pdfForm.previewHint')}</p>
    </>
  );
}
