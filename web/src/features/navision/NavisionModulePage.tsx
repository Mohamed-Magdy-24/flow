import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { Badge, Button, Card, EmptyState, Input, SkeletonRows } from '../../design-system/components';
import { queries } from '../../shared/api/queries';

/**
 * One Navision module, mirrored live: records read straight from NAV through the person's own
 * NAV sign-in, and create / update / delete written straight back. Only published services
 * appear, and NAV's permission sets decide what this NAV user may see or change — Flow widens
 * nothing. There is no NAV push, so the screen re-reads every few seconds; a change made in
 * NAV shows here within that poll plus NAV's own answer time, and a change made here is in
 * NAV as soon as NAV answers.
 */
export function NavisionModulePage() {
  const { t } = useTranslation();
  const { integrationId = '', sourceId = '' } = useParams();
  const client = useQueryClient();
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const params = new URLSearchParams({ page: '1', page_size: '50' });
  if (q.trim()) params.set('q', q.trim());
  const records = useQuery({
    queryKey: ['nav-module-records', integrationId, sourceId, params.toString()],
    queryFn: () => queries.navModuleRecords(integrationId, sourceId, params),
    refetchInterval: 5000,
  });
  const write = useMutation({
    mutationFn: (body: { action: 'create' | 'update' | 'delete'; key?: string; values?: Record<string, string> }) =>
      queries.navModuleWrite(integrationId, sourceId, body),
    onSuccess: (res) => {
      setNotice(t('navision.saved', { ms: res.latencyMs }));
      setEditing(null);
      void client.invalidateQueries({ queryKey: ['nav-module-records', integrationId, sourceId] });
    },
    onError: () => setNotice(t('navision.refused')),
  });

  if (records.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (records.isError || !records.data) {
    return (
      <EmptyState
        tone="error"
        title={t('navision.unreachable')}
        action={<Link to="/settings/integrations">{t('navision.linkMine')}</Link>}
      />
    );
  }
  const data = records.data;
  const columns = [...new Set(data.items.flatMap((r) => Object.keys(r.fields)))].slice(0, 8);

  const startEdit = (key: string, fields: Record<string, string>) => {
    setEditing(key);
    setDraft({ ...fields });
    setNotice(null);
  };

  return (
    <>
      <p className="archive-hint">
        {t('navision.hint')} <Badge tone="neutral">{data.entitySet}</Badge>{' '}
        <Badge tone={data.writable ? 'success' : 'neutral'}>{data.writable ? t('navision.writable') : t('navision.readOnly')}</Badge>{' '}
        <span>{t('navision.latency', { ms: data.latencyMs })}</span>
      </p>
      {notice && <p className="archive-hint" role="status">{notice}</p>}
      <div className="docfilters">
        <div className="docfilters__search">
          <Input label={t('common.search')} value={q} maxLength={100} onChange={(e) => setQ(e.target.value)} />
        </div>
        {data.writable && (
          <Button type="button" onClick={() => startEdit('', Object.fromEntries(columns.map((c) => [c, ''])))}>
            {t('navision.newRecord')}
          </Button>
        )}
      </div>
      {editing !== null && data.writable && (
        <Card title={editing ? t('navision.editRecord', { key: editing }) : t('navision.newRecord')}>
          {Object.keys(draft).map((field) => (
            <Input
              key={field}
              label={field}
              value={draft[field] ?? ''}
              maxLength={2000}
              dir="ltr"
              onChange={(e) => setDraft({ ...draft, [field]: e.target.value })}
            />
          ))}
          <Button
            type="button"
            disabled={write.isPending}
            onClick={() =>
              write.mutate({
                action: editing ? 'update' : 'create',
                ...(editing ? { key: editing } : {}),
                values: Object.fromEntries(Object.entries(draft).filter(([, v]) => v !== '')),
              })
            }
          >
            {t('common.save')}
          </Button>{' '}
          <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
            {t('common.cancel')}
          </Button>
        </Card>
      )}
      <Card flush>
        {data.items.length === 0 ? (
          <EmptyState title={t('navision.empty')} />
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                  {data.writable && <th>{t('navision.actions')}</th>}
                </tr>
              </thead>
              <tbody>
                {data.items.map((r) => (
                  <tr key={r.key}>
                    {columns.map((c) => (
                      <td key={c} dir="ltr">{r.fields[c] ?? ''}</td>
                    ))}
                    {data.writable && (
                      <td>
                        <Button type="button" variant="ghost" onClick={() => startEdit(r.key, r.fields)}>
                          {t('common.edit')}
                        </Button>{' '}
                        <Button
                          type="button"
                          variant="ghost"
                          disabled={write.isPending}
                          onClick={() => write.mutate({ action: 'delete', key: r.key })}
                        >
                          {t('common.delete')}
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {data.truncated && <p className="archive-hint">{t('navision.truncated')}</p>}
    </>
  );
}
