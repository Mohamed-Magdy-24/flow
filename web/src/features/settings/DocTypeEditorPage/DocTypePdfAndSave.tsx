import type { PayloadDto } from '../../../shared/payload';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../design-system/components';
import { PdfTemplatePanel } from '.././PdfTemplatePanel';

/** The print template of this paper and the one button that writes the whole type. */
export function DocTypePdfAndSave({ state, creating, id, valid, reasons, save, setErrors }: PayloadDto) {
  const { t } = useTranslation();
  return (
    <>
      {!creating && id && <PdfTemplatePanel typeId={id} stageRoles={[...new Set(state.steps.map((s: PayloadDto) => s.roleCode).filter((r: string | null): r is string => Boolean(r)))] as string[]} />}
      <div className="docedit__save">
        {!valid && <p className="field__hint" role="status" data-save-reasons="true">{t('docadmin.reason.title')}: {reasons.join(' · ')}</p>}
        <Button disabled={!valid} loading={save.isPending} onClick={() => { setErrors({}); save.mutate(); }}>{creating ? t('docadmin.create') : t('docadmin.save')}</Button>
      </div>
    </>
  );
}
