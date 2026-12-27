import { Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, Dialog, SkeletonRows } from '../../../design-system/components';
import { DateFieldValue } from '../../../shared/DateText';
import { ArchiveDetailFiles, ArchiveDetailLinks } from './ArchiveDetailSections';
import { useArchiveDetailDialog } from './useArchiveDetailDialog';

export function DetailDialog({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const { t } = useTranslation();
  const model = useArchiveDetailDialog(id, onChanged);
  const { can, ui, patch, item, query, remove } = model;
  return (
    <Dialog
      title={item ? item.title : t('common.loading')}
      onClose={onClose}
      actions={
        <>
          {can('archiveDelete') && !ui.confirmDelete && (
            <Button variant="ghost" onClick={() => patch({ confirmDelete: true })}><Trash2 size={15} /> {t('common.delete')}</Button>
          )}
          {ui.confirmDelete && (
            <Button loading={remove.isPending} onClick={() => remove.mutate()}><Trash2 size={15} /> {t('common.confirm')}</Button>
          )}
          <Button variant="ghost" onClick={onClose}>{t('common.close')}</Button>
        </>
      }
    >
      {query.isLoading || !item ? (
        <SkeletonRows label={t('common.loading')} />
      ) : (
        <>
          <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
            {[item.siteCode, item.typeCode, <DateFieldValue key="d" value={item.docDate} />, item.referenceNo, item.createdByName]
              .filter(Boolean)
              .map((part, i) => (
                <span key={i}>{i > 0 ? ' · ' : ''}<bdi>{part}</bdi></span>
              ))}
          </p>
          {item.notes && <p style={{ margin: 0, fontSize: 'var(--text-sm)' }}>{item.notes}</p>}
          {ui.confirmDelete && <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-danger)' }}>{t('archive.deleteConfirm')}</p>}
          <ArchiveDetailFiles model={model} />
          <ArchiveDetailLinks model={model} />
        </>
      )}
    </Dialog>
  );
}
