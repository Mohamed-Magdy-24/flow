import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, EmptyState, Table, useToast, type Column } from '../../../design-system/components';
import { api, downloadFile } from '../../../shared/api/client';
import { ConfigTransferStatus, type ConfigTransferReport, type ConfigTransferRow } from '../../../shared/api/types';
import { useApiError } from '../../../shared/hooks/useApiError';
import { DateText } from '../../../shared/DateText';
import { ENTITIES } from './Entities';
import { pendingOutcome } from '../pendingChangeDto';
import { usePendingOutcomeNotice } from '../usePendingChanges';
import { HISTORY_PAGE_SIZE } from './HistoryPageSize';

interface ConfigTransferView {
  file: { name: string; text: string } | null; preview: ConfigTransferReport | null; showAllTransfers: boolean;
}
const INITIAL_CONFIG_TRANSFER: ConfigTransferView = { file: null, preview: null, showAllTransfers: false };

export function useConfigurationTransferController(allowed: boolean) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const noticePending = usePendingOutcomeNotice();
  const { state, setter } = useViewModelState(INITIAL_CONFIG_TRANSFER);
  const { file, preview, showAllTransfers } = state;
  const setFile = setter('file'); const setPreview = setter('preview'); const setShowAllTransfers = setter('showAllTransfers');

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
    onError: (e) => { setPreview(null); toast('error', apiError(e)); },
  });
  const apply = useMutation({
    mutationFn: async (payload: unknown) => api<unknown>('/configuration/import', { method: 'POST', body: { file: payload, dryRun: false } }),
    onSuccess: async (result) => {
      setFile(null);
      if (pendingOutcome(result)) {
        await noticePending(result);
      } else {
        setPreview(result as ConfigTransferReport);
        toast('success', t('configTransfer.applied'));
      }
      await queryClient.invalidateQueries({ queryKey: ['config-transfers'] });
      await queryClient.invalidateQueries();
    },
    onError: (e) => toast('error', apiError(e)),
  });
  return { t, toast, file, setFile, preview, setPreview, showAllTransfers, setShowAllTransfers, exportConfiguration, check, apply, allowed };
}

export function ConfigurationTransferCards({
  controller,
}: {
  controller: ReturnType<typeof useConfigurationTransferController>;
}) {
  const { t, toast, file, setFile, preview, setPreview, exportConfiguration, check, apply } = controller;
  const choose = async (chosen: File | undefined) => {
    setPreview(null);
    if (!chosen) { setFile(null); return; }
    const text = await chosen.text();
    try { JSON.parse(text); } catch { setFile(null); toast('error', t('configTransfer.notJson')); return; }
    setFile({ name: chosen.name, text });
    check.mutate(JSON.parse(text));
  };
  const currentPayload = () => {
    if (!file) return null;
    try { return JSON.parse(file.text); } catch { return null; }
  };
  return (
    <>
      <div className="configTransfer__grid">
        <Card title={t('configTransfer.exportTitle')}>
          <p className="configTransfer__text">{t('configTransfer.exportBody')}</p>
          <Button onClick={() => exportConfiguration.mutate()} disabled={exportConfiguration.isPending}>
            {exportConfiguration.isPending ? t('configTransfer.exporting') : t('configTransfer.exportAction')}
          </Button>
        </Card>
        <Card title={t('configTransfer.importTitle')}>
          <p className="configTransfer__text">{t('configTransfer.importBody')}</p>
          <input type="file" accept="application/json,.json" aria-label={t('configTransfer.chooseFile')} className="configTransfer__file"
            onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ''; }} />
          {file ? <p className="configTransfer__text">{t('configTransfer.chosen', { name: file.name })}</p> : null}
          {check.isPending ? <p className="configTransfer__text">{t('configTransfer.checking')}</p> : null}
          {preview ? <Button onClick={() => { const payload = currentPayload(); if (payload) apply.mutate(payload); }} disabled={apply.isPending}>
            {apply.isPending ? t('configTransfer.applying') : t('configTransfer.applyAction')}
          </Button> : null}
        </Card>
      </div>
      {preview ? <ConfigurationTransferReportCard preview={preview} /> : null}
    </>
  );
}

export function ConfigurationTransferReportCard({ preview }: { preview: ConfigTransferReport }) {
  const { t } = useTranslation();
  const reportColumns: Column<ConfigTransferReport['counts'][keyof ConfigTransferReport['counts']] & { entity: string }>[] = [
    { key: 'entity', header: t('configTransfer.entity'), render: (row) => t(`configTransfer.entities.${row.entity}`) },
    { key: 'created', header: t('configTransfer.created'), render: (row) => row.created },
    { key: 'updated', header: t('configTransfer.updated'), render: (row) => row.updated },
    { key: 'unchanged', header: t('configTransfer.unchanged'), render: (row) => row.unchanged },
    { key: 'skipped', header: t('configTransfer.skipped'), render: (row) => row.skipped },
  ];
  const reportRows = ENTITIES.map((entity) => ({ entity, ...preview.counts[entity] }));
  return (
    <Card className="configTransfer__report" title={preview.dryRun ? t('configTransfer.previewTitle') : t('configTransfer.appliedTitle')}>
      <p className="configTransfer__text">{preview.dryRun ? t('configTransfer.previewBody') : t('configTransfer.appliedBody')}</p>
      <Table columns={reportColumns} rows={reportRows} rowKey={(row) => row.entity} />
      {preview.accountsNeedingPassword.length > 0 ? (
        <div className="configTransfer__warnings">
          <h4>{t('configTransfer.accountsTitle')}</h4>
          <p className="configTransfer__text">{t('configTransfer.accountsBody')}</p>
          <ul>{preview.accountsNeedingPassword.map((email) => <li key={email}>{email}</li>)}</ul>
        </div>
      ) : null}
      {preview.warnings.length > 0 ? (
        <div className="configTransfer__warnings">
          <h4>{t('configTransfer.warningsTitle')}</h4>
          <ul>{preview.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
        </div>
      ) : null}
    </Card>
  );
}

export function ConfigurationTransferHistory({
  rows,
  showAll,
  onToggle,
}: {
  rows: ConfigTransferRow[];
  showAll: boolean;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  const visible = showAll ? rows : rows.slice(0, HISTORY_PAGE_SIZE);
  const columns: Column<ConfigTransferRow>[] = [
    { key: 'at', header: t('configTransfer.when'), render: (row) => <DateText value={row.at} withTime /> },
    { key: 'kind', header: t('configTransfer.kind'), render: (row) => t(`configTransfer.kinds.${row.kind}`) },
    { key: 'status', header: t('common.status'), render: (row) => <Badge tone={row.status === ConfigTransferStatus.Applied ? 'success' : row.status === ConfigTransferStatus.Failed ? 'danger' : 'neutral'}>{t(`configTransfer.statuses.${row.status}`)}</Badge> },
    { key: 'actor', header: t('configTransfer.actor'), render: (row) => row.actorName ?? '—' },
    { key: 'checksum', header: t('configTransfer.checksum'), render: (row) => <code className="configTransfer__checksum">{row.checksum.slice(0, 12)}</code> },
  ];
  return (
    <Card className="configTransfer__history" title={t('configTransfer.historyTitle')}>
      {rows.length === 0 ? <EmptyState title={t('configTransfer.historyEmpty')} /> : (
        <>
          <Table columns={columns} rows={visible} rowKey={(row) => row.id} />
          {rows.length > HISTORY_PAGE_SIZE ? (
            <Button size="sm" variant="secondary" onClick={onToggle}>
              {showAll ? t('configTransfer.showLess') : t('configTransfer.showAll', { count: rows.length })}
            </Button>
          ) : null}
        </>
      )}
    </Card>
  );
}
