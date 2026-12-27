import { useTranslation } from 'react-i18next';
import { Card } from '../../../design-system/components';
import { PdfField } from './PdfField';
import { usePdfTemplateController } from './usePdfTemplateController';
import { PdfTemplatePreview } from './PdfTemplatePreview';
import { PdfTemplateFields } from './PdfTemplateFields';
import { round2 } from './Round2';

export function PdfTemplatePanel({ typeId, stageRoles }: { typeId: string; stageRoles: string[] }) {
  const { t } = useTranslation();
  const c = usePdfTemplateController(typeId);
  const patchNorm = (i: number, norm: NonNullable<PdfField['norm']>) => {
    const f = c.fields[i];
    const page = f ? c.pages[f.page] : undefined;
    if (!f || !page) return;
    c.setFields((all) => all.map((field, k) => k === i ? {
      ...field, norm,
      x: round2(norm.x * page.width),
      y: round2(page.height - (norm.y + norm.height) * page.height),
      width: round2(norm.width * page.width),
      height: round2(norm.height * page.height),
    } : field));
  };
  return (
    <Card>
      <h3 className="card__title">{t('pdfForm.title')}</h3>
      <p className="field__hint docedit__note">{t('pdfForm.hint')}</p>
      <div className="docedit__foot">
        <label className="field__hint">
          {c.existing.data?.fileName ?? t('pdfForm.noTemplate')}
          <input type="file" accept="application/pdf,image/png,image/jpeg" aria-label={t('pdfForm.upload')}
            onChange={(e) => { const file = e.target.files?.[0]; if (file) c.upload.mutate(file); }} />
        </label>
      </div>
      {c.scanKind === 'scan' && c.fields.length === 0 && <p className="field__hint" role="status">{t('pdfForm.scanNote')}</p>}
      {c.ocr && c.fields.length > 0 && <p className="field__hint" role="status">{t('pdfForm.ocrNote')}</p>}
      <PdfTemplatePreview fields={c.fields} pages={c.pages} previewUrl={c.previewUrl} previewPage={c.previewPage}
        selected={c.selected} previewRef={c.previewRef} setPreviewPage={c.setPreviewPage}
        setSelected={c.setSelected} patchNorm={patchNorm} />
      <PdfTemplateFields fields={c.fields} pages={c.pages} stageRoles={stageRoles} offsetX={c.offsetX}
        offsetY={c.offsetY} savePending={c.save.isPending} setFields={c.setFields}
        setOffsetX={c.setOffsetX} setOffsetY={c.setOffsetY} setSelected={c.setSelected}
        onSave={() => c.save.mutate()} />
    </Card>
  );
}
