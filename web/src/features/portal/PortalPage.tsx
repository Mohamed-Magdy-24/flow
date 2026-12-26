import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '../../layout/PageHeader';
import { downloadFile, fetchBlobUrl } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import type { PortalPaper } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import { useToast } from '../../design-system/components';
import { PortalView } from './PortalParts';
import './PortalPage.css';

export function PortalPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  const connections = useQuery({ queryKey: ['portal-connections'], queryFn: queries.portalConnections });
  const [selectedId, setSelectedId] = useState('');
  const [form, setForm] = useState({ username: '', password: '', environment: 'production' as 'preproduction' | 'production', siteId: '' });
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const items = connections.data?.items ?? [];
  const selected = items.find((item) => item.id === selectedId) ?? items[0];
  const params = new URLSearchParams({ page: String(page) });
  if (q.trim()) params.set('q', q.trim());
  if (type.trim()) params.set('type', type.trim());
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  const papers = useQuery({
    queryKey: ['portal-papers', selected?.id, params.toString()],
    queryFn: () => queries.portalPapers(selected!.id, params),
    enabled: Boolean(selected),
  });
  const connect = useMutation({
    mutationFn: () => queries.portalConnect({ username: form.username.trim(), password: form.password, environment: form.environment, siteId: form.siteId || null }),
    onSuccess: async (saved) => { setForm({ ...form, password: '' }); setSelectedId(saved.id); toast('success', t('portal.connected')); await queryClient.invalidateQueries({ queryKey: ['portal-connections'] }); },
    onError: (error) => toast('error', apiError(error)),
  });
  const disconnect = useMutation({
    mutationFn: (id: string) => queries.portalDisconnect(id),
    onSuccess: async () => { toast('success', t('portal.disconnected')); await queryClient.invalidateQueries({ queryKey: ['portal-connections'] }); },
    onError: (error) => toast('error', apiError(error)),
  });
  const openPdf = async (paper: PortalPaper, print: boolean) => {
    if (!selected) return;
    const url = await fetchBlobUrl(`/portal/connections/${selected.id}/papers/${encodeURIComponent(paper.uuid)}/pdf`);
    if (!url) return toast('error', t('errors.unknown'));
    const opened = window.open(url, '_blank', 'noopener');
    if (print && opened) opened.addEventListener('load', () => opened.print());
  };
  const downloadPdf = (paper: PortalPaper) => {
    if (selected) void downloadFile(`/portal/connections/${selected.id}/papers/${encodeURIComponent(paper.uuid)}/pdf?download=1`, `eta-${paper.uuid}.pdf`).catch((error) => toast('error', apiError(error)));
  };
  return (
    <>
      <PageHeader title={t('portal.title')} subtitle={t('portal.subtitle')} />
      <PortalView
        profile={profile} connections={connections} selected={selected} items={items}
        form={form} setForm={setForm} connect={connect} disconnect={disconnect}
        q={q} setQ={setQ} type={type} setType={setType} from={from} setFrom={setFrom}
        to={to} setTo={setTo} page={page} setPage={setPage} setSelectedId={setSelectedId}
        papers={papers} data={papers.data} openPdf={openPdf} downloadPdf={downloadPdf}
      />
    </>
  );
}
