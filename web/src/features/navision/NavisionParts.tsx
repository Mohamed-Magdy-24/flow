import type { PayloadDto } from '../../shared/payload';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, EmptyState, Input } from '../../design-system/components';
import '../documents/DocumentListPage.css';

export function NavisionRecordView({
  data, q, setQ, editing, setEditing, draft, setDraft, notice, startEdit, write,
}: PayloadDto) {
  const { t } = useTranslation();
  const columns = [...new Set(data.items.flatMap((record: PayloadDto) => Object.keys(record.fields)))].slice(0, 8) as string[];
  return (
    <>
      <p className="archive-hint">
        {t('navision.hint')} <Badge tone="neutral">{data.entitySet}</Badge>{' '}
        <Badge tone={data.writable ? 'success' : 'neutral'}>{data.writable ? t('navision.writable') : t('navision.readOnly')}</Badge>{' '}
        <span>{t('navision.latency', { ms: data.latencyMs })}</span>
      </p>
      {notice && <p className="archive-hint" role="status">{notice}</p>}
      <div className="docfilters">
        <div className="docfilters__search"><Input label={t('common.search')} value={q} maxLength={100} onChange={(event) => setQ(event.target.value)} /></div>
        {data.writable && <Button type="button" onClick={() => startEdit('', Object.fromEntries(columns.map((column) => [column, ''])))}>{t('navision.newRecord')}</Button>}
      </div>
      {editing !== null && data.writable && (
        <Card title={editing ? t('navision.editRecord', { key: editing }) : t('navision.newRecord')}>
          {Object.keys(draft).map((field) => <Input key={field} label={field} value={draft[field] ?? ''} maxLength={2000} dir="ltr" onChange={(event) => setDraft({ ...draft, [field]: event.target.value })} />)}
          <Button type="button" disabled={write.isPending} onClick={() => write.mutate({
            action: editing ? 'update' : 'create', ...(editing ? { key: editing } : {}),
            values: Object.fromEntries(Object.entries(draft).filter(([, value]) => value !== '')),
          })}>{t('common.save')}</Button>{' '}
          <Button type="button" variant="ghost" onClick={() => setEditing(null)}>{t('common.cancel')}</Button>
        </Card>
      )}
      <Card flush>
        {data.items.length === 0 ? <EmptyState title={t('navision.empty')} /> : (
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead><tr>{columns.map((column) => <th key={column}>{column}</th>)}{data.writable && <th>{t('navision.actions')}</th>}</tr></thead>
              <tbody>{data.items.map((record: PayloadDto) => (
                <tr key={record.key}>
                  {columns.map((column) => <td key={column} dir="ltr">{record.fields[column] ?? ''}</td>)}
                  {data.writable && <td>
                    <Button type="button" variant="ghost" onClick={() => startEdit(record.key, record.fields)}>{t('common.edit')}</Button>{' '}
                    <Button type="button" variant="ghost" disabled={write.isPending} onClick={() => write.mutate({ action: 'delete', key: record.key })}>{t('common.delete')}</Button>
                  </td>}
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Card>
      {data.truncated && <p className="archive-hint">{t('navision.truncated')}</p>}
    </>
  );
}
