import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Input, Select, useToast } from '../../design-system/components';
import { api, uploadFile } from '../../shared/api/client';
import { useApiError } from '../../shared/hooks/useApiError';

export interface PdfField {
  key: string;
  label: string;
  kind: 'text' | 'number' | 'date' | 'checkbox' | 'signature';
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  source: 'acroform' | 'line' | 'box' | 'checkbox';
  roleCode?: string | null;
  acroName?: string;
}

interface TemplateState {
  fileName: string | null;
  fields: PdfField[];
  printOffsetX: number;
  printOffsetY: number;
  kind?: 'acroform' | 'flat' | 'scan';
}

/**
 * The printed PDF form behind this paper type. Upload it once and the system scans it -
 * AcroForm widgets exactly, printed blanks by their lines and labels, a scan reported as a
 * scan. Confirm each field, say which stage role signs under each signature line, and set
 * the printer calibration for inputs-only printing onto pre-printed stock.
 */
export function PdfTemplatePanel({ typeId, stageRoles }: { typeId: string; stageRoles: string[] }) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const [fields, setFields] = useState<PdfField[]>([]);
  const [offsetX, setOffsetX] = useState('0');
  const [offsetY, setOffsetY] = useState('0');
  const [scanKind, setScanKind] = useState<string | null>(null);

  const existing = useQuery({
    queryKey: ['pdf-template', typeId],
    queryFn: () => api<TemplateState>(`/admin/document-types/${typeId}/pdf-template`),
  });
  useEffect(() => {
    if (!existing.data) return;
    setFields(existing.data.fields);
    setOffsetX(String(existing.data.printOffsetX));
    setOffsetY(String(existing.data.printOffsetY));
  }, [existing.data]);

  const upload = useMutation({
    mutationFn: (file: File) => uploadFile<TemplateState & { kind: string }>(`/admin/document-types/${typeId}/pdf-template`, file),
    onSuccess: (data) => {
      setFields(data.fields);
      setScanKind(data.kind);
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

  return (
    <Card>
      <h3 className="card__title">{t('pdfForm.title')}</h3>
      <p className="field__hint docedit__note">{t('pdfForm.hint')}</p>
      <div className="docedit__foot">
        <label className="field__hint">
          {existing.data?.fileName ?? t('pdfForm.noTemplate')}
          <input
            type="file"
            accept="application/pdf"
            aria-label={t('pdfForm.upload')}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) upload.mutate(file);
            }}
          />
        </label>
      </div>
      {scanKind === 'scan' && <p className="field__hint" role="status">{t('pdfForm.scanNote')}</p>}
      {fields.length > 0 && (
        <>
          <ol className="docedit__list">
            {fields.map((f, i) => (
              <li key={`${f.key}-${i}`} className="docedit__row docedit__row--field">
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
