import { useTranslation } from 'react-i18next';
import { Button, Input, Select } from '../../../design-system/components';
import { PdfField } from './PdfField';

export function PdfTemplateFields({
  fields, pages, stageRoles, offsetX, offsetY, savePending, setFields, setOffsetX, setOffsetY, setSelected, onSave,
}: {
  fields: PdfField[];
  pages: { width: number; height: number }[];
  stageRoles: string[];
  offsetX: string;
  offsetY: string;
  savePending: boolean;
  setFields: React.Dispatch<React.SetStateAction<PdfField[]>>;
  setOffsetX: (value: string) => void;
  setOffsetY: (value: string) => void;
  setSelected: (index: number | null) => void;
  onSave: () => void;
}) {
  const { t } = useTranslation();
  const patch = (i: number, next: Partial<PdfField>) => setFields((all) => all.map((f, k) => (k === i ? { ...f, ...next } : f)));
  const patchPoints = (i: number, key: 'x' | 'y' | 'width' | 'height', raw: string) => {
    const value = Number(raw);
    if (!Number.isFinite(value)) return;
    const f = fields[i]; if (!f) return;
    const next = { ...f, [key]: value };
    const page = pages[f.page];
    if (page) next.norm = { x: next.x / page.width, y: 1 - (next.y + next.height) / page.height, width: next.width / page.width, height: next.height / page.height };
    patch(i, next);
  };
  if (fields.length === 0) return null;
  return (
    <>
      <ol className="docedit__list">
        {fields.map((f, i) => (
          <li key={`${f.key}-${i}`} className="docedit__row docedit__row--field" onClick={() => setSelected(i)}>
            <Input label={t('pdfForm.fieldLabel')} required value={f.label} onChange={(e) => patch(i, { label: e.target.value })} maxLength={120} />
            <Select label={t('pdfForm.fieldKind')} required value={f.kind} onChange={(e) => patch(i, { kind: e.target.value as PdfField['kind'] })}>
              {(['text', 'number', 'date', 'checkbox', 'signature'] as const).map((kind) => <option key={kind} value={kind}>{t(`pdfForm.kind.${kind}`)}</option>)}
            </Select>
            {f.kind === 'signature' ? (
              <Select label={t('pdfForm.signsAtStage')} optional value={f.roleCode ?? ''} onChange={(e) => patch(i, { roleCode: e.target.value || null })}>
                <option value="">{t('pdfForm.chooseRole')}</option>
                {stageRoles.map((role) => <option key={role} value={role}>{t(`roles.${role}`, { defaultValue: role })}</option>)}
              </Select>
            ) : <span className="field__hint">{t('pdfForm.page', { page: f.page + 1 })}</span>}
            {f.confidence !== undefined && <span className="pdftpl__confidence">{t('pdfForm.confidence', { percent: Math.round(f.confidence * 100) })}</span>}
            <Input label={t('pdfForm.posX')} required value={String(f.x)} onChange={(e) => patchPoints(i, 'x', e.target.value)} inputMode="decimal" />
            <Input label={t('pdfForm.posY')} required value={String(f.y)} onChange={(e) => patchPoints(i, 'y', e.target.value)} inputMode="decimal" />
            <Input label={t('pdfForm.posWidth')} required value={String(f.width)} onChange={(e) => patchPoints(i, 'width', e.target.value)} inputMode="decimal" />
            <Input label={t('pdfForm.posHeight')} required value={String(f.height)} onChange={(e) => patchPoints(i, 'height', e.target.value)} inputMode="decimal" />
            <Button variant="ghost" size="sm" onClick={() => setFields((all) => all.filter((_, k) => k !== i))}>{t('docadmin.remove')}</Button>
          </li>
        ))}
      </ol>
      <div className="docedit__row docedit__row--field">
        <Input label={t('pdfForm.offsetX')} optional value={offsetX} onChange={(e) => setOffsetX(e.target.value)} inputMode="decimal" />
        <Input label={t('pdfForm.offsetY')} optional value={offsetY} onChange={(e) => setOffsetY(e.target.value)} inputMode="decimal" />
      </div>
      <p className="field__hint">{t('pdfForm.offsetHint')}</p>
      <div className="docedit__foot"><Button loading={savePending} onClick={onSave}>{t('pdfForm.saveMap')}</Button></div>
    </>
  );
}
