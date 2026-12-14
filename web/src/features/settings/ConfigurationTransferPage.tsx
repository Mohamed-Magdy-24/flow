import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, EmptyState, SkeletonRows, Table, useToast, type Column } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { api, downloadFile } from '../../shared/api/client';
import type { ConfigTransferReport, ConfigTransferRow } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import './ConfigurationTransferPage.css';
import { DateText } from '../../shared/DateText';

const ENTITIES = ['factory', 'department', 'cycle', 'document_type', 'account', 'access', 'budget'] as const;

/** How many transfers the history shows before the reader asks for the rest. */
const HISTORY_PAGE_SIZE = 5;

/**
 * Moving the whole configuration in and out as one file. The import is checked first: the server runs
 * the whole import and rolls it back, so the preview the administrator reads is the change set that
 * would actually be written, and only then is the real import one click away.
 */
export function ConfigurationTransferPage() {
  const { t } = useTranslation();
  const { can } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const allowed = can('configTransfer');
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [preview, setPreview] = useState<ConfigTransferReport | null>(null);
  const [showAllTransfers, setShowAllTransfers] = useState(false);

  const history = useQuery({
    queryKey: ['config-transfers'],
    queryFn: () => api<{ items: ConfigTransferRow[] }>('/configuration/transfers'),
    enabled: allowed,
  });

  const exportConfiguration = useMutation({
    mutationFn: () => downloadFile('/configuration/export', `flow-configuration-${new Date().toISOString().slice(0, 10)}.json`),
    onSuccess: async () => {
      toast('success', t('configTransfer.exported'));
      await queryClient.invalidateQueries({ queryKey: ['config-transfers'] });
    },
    onError: (e) => toast('error', apiError(e)),
  });

  const check = useMutation({
    mutationFn: async (payload: unknown) => api<ConfigTransferReport>('/configuration/import', { method: 'POST', body: { file: payload, dryRun: true } }),
    onSuccess: (report) => setPreview(report),
    onError: (e) => {
      setPreview(null);
      toast('error', apiError(e));
    },
  });

  const apply = useMutation({
    mutationFn: async (payload: unknown) => api<ConfigTransferReport>('/configuration/import', { method: 'POST', body: { file: payload, dryRun: false } }),
    onSuccess: async (report) => {
      setPreview(report);
      setFile(null);
      toast('success', t('configTransfer.applied'));
      await queryClient.invalidateQueries({ queryKey: ['config-transfers'] });
      await queryClient.invalidateQueries();
    },
    onError: (e) => toast('error', apiError(e)),
  });

  const choose = async (chosen: File | undefined) => {
    setPreview(null);
    if (!chosen) {
      setFile(null);
      return;
    }
    const text = await chosen.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      setFile(null);
      toast('error', t('configTransfer.notJson'));
      return;
    }
    setFile({ name: chosen.name, text });
    check.mutate(parsed);
  };

  const currentPayload = (): unknown => {
    if (!file) return null;
    try {
      return JSON.parse(file.text);
    } catch {
      return null;
    }
  };

  if (!allowed) return <EmptyState title={t('common.noAccessPage')} />;
  if (history.isLoading) return <SkeletonRows label={t('common.loading')} />;

  const reportColumns: Column<ConfigTransferReport['counts'][keyof ConfigTransferReport['counts']] & { entity: string }>[] = [
    { key: 'entity', header: t('configTransfer.entity'), render: (row) => t(`configTransfer.entities.${row.entity}`) },
    { key: 'created', header: t('configTransfer.created'), render: (row) => row.created },
    { key: 'updated', header: t('configTransfer.updated'), render: (row) => row.updated },
    { key: 'unchanged', header: t('configTransfer.unchanged'), render: (row) => row.unchanged },
    { key: 'skipped', header: t('configTransfer.skipped'), render: (row) => row.skipped },
  ];
  const reportRows = preview ? ENTITIES.map((entity) => ({ entity, ...preview.counts[entity] })) : [];

  const transfers = history.data?.items ?? [];
  const visibleTransfers = showAllTransfers ? transfers : transfers.slice(0, HISTORY_PAGE_SIZE);

  const historyColumns: Column<ConfigTransferRow>[] = [
    { key: 'at', header: t('configTransfer.when'), render: (row) => <DateText value={row.at} withTime /> },
    { key: 'kind', header: t('configTransfer.kind'), render: (row) => t(`configTransfer.kinds.${row.kind}`) },
    { key: 'status', header: t('common.status'), render: (row) => <Badge tone={row.status === 'applied' ? 'success' : row.status === 'failed' ? 'danger' : 'neutral'}>{t(`configTransfer.statuses.${row.status}`)}</Badge> },
    { key: 'actor', header: t('configTransfer.actor'), render: (row) => row.actorName ?? '—' },
    { key: 'checksum', header: t('configTransfer.checksum'), render: (row) => <code className="configTransfer__checksum">{row.checksum.slice(0, 12)}</code> },
  ];

  return (
    <>
      <PageHeader title={t('configTransfer.title')} subtitle={t('configTransfer.subtitle')} />
      <div className="configTransfer__grid">
        <Card title={t('configTransfer.exportTitle')}>
          <p className="configTransfer__text">{t('configTransfer.exportBody')}</p>
          <Button onClick={() => exportConfiguration.mutate()} disabled={exportConfiguration.isPending}>
            {exportConfiguration.isPending ? t('configTransfer.exporting') : t('configTransfer.exportAction')}
          </Button>
        </Card>
        <Card title={t('configTransfer.importTitle')}>
          <p className="configTransfer__text">{t('configTransfer.importBody')}</p>
          <input
            type="file"
            accept="application/json,.json"
            aria-label={t('configTransfer.chooseFile')}
            className="configTransfer__file"
            onChange={(e) => {
              void choose(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          {file ? <p className="configTransfer__text">{t('configTransfer.chosen', { name: file.name })}</p> : null}
          {check.isPending ? <p className="configTransfer__text">{t('configTransfer.checking')}</p> : null}
          {preview ? (
            <Button
              onClick={() => {
                const payload = currentPayload();
                if (payload) apply.mutate(payload);
              }}
              disabled={apply.isPending}
            >
              {apply.isPending ? t('configTransfer.applying') : t('configTransfer.applyAction')}
            </Button>
          ) : null}
        </Card>
      </div>

      {preview ? (
        <Card className="configTransfer__report" title={preview.dryRun ? t('configTransfer.previewTitle') : t('configTransfer.appliedTitle')}>
          <p className="configTransfer__text">{preview.dryRun ? t('configTransfer.previewBody') : t('configTransfer.appliedBody')}</p>
          <Table columns={reportColumns} rows={reportRows} rowKey={(row) => row.entity} />
          {preview.accountsNeedingPassword.length > 0 ? (
            <div className="configTransfer__warnings">
              <h4>{t('configTransfer.accountsTitle')}</h4>
              <p className="configTransfer__text">{t('configTransfer.accountsBody')}</p>
              <ul>
                {preview.accountsNeedingPassword.map((email) => (
                  <li key={email}>{email}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {preview.warnings.length > 0 ? (
            <div className="configTransfer__warnings">
              <h4>{t('configTransfer.warningsTitle')}</h4>
              <ul>
                {preview.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>
      ) : null}

      <Card className="configTransfer__history" title={t('configTransfer.historyTitle')}>
        {(history.data?.items.length ?? 0) === 0 ? (
          <EmptyState title={t('configTransfer.historyEmpty')} />
        ) : (
          <>
            <Table columns={historyColumns} rows={visibleTransfers} rowKey={(row) => row.id} />
            {transfers.length > HISTORY_PAGE_SIZE ? (
              <Button size="sm" variant="secondary" onClick={() => setShowAllTransfers((open) => !open)}>
                {showAllTransfers ? t('configTransfer.showLess') : t('configTransfer.showAll', { count: transfers.length })}
              </Button>
            ) : null}
          </>
        )}
      </Card>
    </>
  );
}
