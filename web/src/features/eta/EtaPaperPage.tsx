import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { Badge, Button, Card, EmptyState, Input, Select, SkeletonRows, Table, Textarea, useToast, type Column } from '../../design-system/components';
import { DateField } from '../../shared/DateField';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';
import type { EtaInvoiceState, EtaProfile, EtaSubmission, EtaTaxCode } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import { DateText } from '../../shared/DateText';
import './EtaPages.css';

interface LineDraft {
  description: string;
  itemType: 'EGS' | 'GS1';
  itemCode: string;
  unitType: string;
  quantity: string;
  unitPrice: string;
  discountRate: string;
  taxKey: string;
}

const EMPTY_LINE: LineDraft = { description: '', itemType: 'EGS', itemCode: '', unitType: 'EA', quantity: '1', unitPrice: '', discountRate: '', taxKey: '' };

const addressFields = ['governate', 'regionCity', 'street', 'buildingNumber', 'postalCode', 'floor', 'room', 'landmark', 'additionalInformation'] as const;

/**
 * The invoice this paper carries, before anything leaves the building.
 *
 * The receiver and the lines are typed here from the paper itself; the issuer, the activity code and
 * every rate come from the factory's own configuration, so this screen cannot invent a tax. The
 * preview below is the exact document Flow would sign: it is what gets hashed and what ETA is asked
 * to accept, and it is shown before the sign button is reachable. Below it sits the record of every
 * submission, with what ETA answered.
 */
export function EtaPaperPage() {
  const { id = '' } = useParams();
  const { t } = useTranslation();
  const { can } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();

  const state = useQuery({ queryKey: ['eta-document', id], queryFn: () => api<EtaInvoiceState>(`/documents/${id}/eta`) });
  const codes = useQuery({ queryKey: ['eta-tax-codes', state.data?.paper.siteId], queryFn: () => api<EtaTaxCode[]>(`/eta/tax-codes?siteId=${state.data?.paper.siteId}`), enabled: Boolean(state.data?.paper.siteId) });
  const bridge = useQuery({ queryKey: ['eta-bridge'], queryFn: () => api<{ configured: boolean }>('/eta/bridge'), enabled: can('etaSubmit') });
  const profile = useQuery({
    queryKey: ['eta-profile', state.data?.paper.siteId],
    queryFn: () => api<EtaProfile>(`/eta/profile?siteId=${state.data?.paper.siteId}`),
    enabled: Boolean(state.data?.paper.siteId) && can('etaSubmit'),
  });
  const attempts = useQuery({
    queryKey: ['eta-attempts', id],
    queryFn: () => api<EtaSubmission[]>(`/documents/${id}/eta/attempts`),
    enabled: can('etaInvoice'),
  });

  const [receiver, setReceiver] = useState({ type: 'B' as 'B' | 'P' | 'F', id: '', name: '', address: {} as Record<string, string>, invoiceDate: '', paymentTerms: '' });
  const [lines, setLines] = useState<LineDraft[]>([{ ...EMPTY_LINE }]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const data = state.data;
    if (!data) return;
    if (data.receiver) {
      setReceiver({
        type: data.receiver.receiverType,
        id: data.receiver.receiverId,
        name: data.receiver.receiverName,
        address: Object.fromEntries(addressFields.map((f) => [f, (data.receiver as unknown as Record<string, string | null>)[f] ?? ''])) as Record<string, string>,
        invoiceDate: data.receiver.invoiceDate.slice(0, 10),
        paymentTerms: data.receiver.paymentTerms ?? '',
      });
    }
    if (data.lines.length > 0) {
      setLines(
        data.lines.map((l) => ({
          description: l.description,
          itemType: l.itemType,
          itemCode: l.itemCode,
          unitType: l.unitType,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
          discountRate: l.discountRate ?? '',
          taxKey: `${l.taxCode}|${l.taxSubtype}`,
        })),
      );
    }
  }, [state.data]);

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['eta-document', id] });
    await queryClient.invalidateQueries({ queryKey: ['eta-attempts', id] });
  };

  const save = useMutation({
    mutationFn: () =>
      api(`/documents/${id}/eta`, {
        method: 'PUT',
        body: {
          receiver: {
            type: receiver.type,
            id: receiver.id.trim(),
            name: receiver.name.trim(),
            address: {
              country: 'EG',
              governate: receiver.address.governate ?? '',
              regionCity: receiver.address.regionCity ?? '',
              street: receiver.address.street ?? '',
              buildingNumber: receiver.address.buildingNumber ?? '',
              postalCode: receiver.address.postalCode || null,
              floor: receiver.address.floor || null,
              room: receiver.address.room || null,
              landmark: receiver.address.landmark || null,
              additionalInformation: receiver.address.additionalInformation || null,
            },
          },
          invoiceDate: receiver.invoiceDate,
          paymentTerms: receiver.paymentTerms.trim() || null,
          lines: lines.map((l) => {
            const [taxCode, taxSubtype] = l.taxKey.split('|');
            return {
              description: l.description.trim(),
              itemType: l.itemType,
              itemCode: l.itemCode.trim(),
              unitType: l.unitType.trim(),
              quantity: l.quantity.trim(),
              unitPrice: l.unitPrice.trim(),
              discountRate: l.discountRate.trim() || null,
              taxCode,
              taxSubtype: taxSubtype ?? '',
            };
          }),
        },
      }),
    onSuccess: async () => {
      setErrors({});
      toast('success', t('eta.saved'));
      await invalidate();
    },
    onError: (e) => {
      setErrors({});
      toast('error', apiError(e));
    },
  });

  const generate = useMutation({
    mutationFn: () => api<{ total: string; canonicalHash: string }>(`/documents/${id}/eta/generate`, { method: 'POST' }),
    onSuccess: async (r) => {
      toast('success', t('eta.generated', { total: r.total }));
      await invalidate();
    },
    onError: (e) => toast('error', apiError(e)),
  });

  const sign = useMutation({
    mutationFn: () => api<{ status: string }>(`/documents/${id}/eta/sign`, { method: 'POST' }),
    onSuccess: async () => {
      toast('success', t('eta.signed'));
      await invalidate();
    },
    onError: (e) => toast('error', apiError(e)),
  });

  const submit = useMutation({
    mutationFn: () => api<{ outcome: string; httpStatus: number; etaUuid: string | null; errorCode: string | null }>(`/documents/${id}/eta/submit`, { method: 'POST' }),
    onSuccess: async (r) => {
      toast(r.outcome === 'accepted' ? 'success' : 'error', r.outcome === 'accepted' ? t('eta.accepted', { uuid: r.etaUuid ?? '' }) : t('eta.notAccepted', { code: r.errorCode ?? r.httpStatus }));
      await invalidate();
    },
    onError: (e) => toast('error', apiError(e)),
  });

  if (state.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (state.isError || !state.data) return <EmptyState tone="error" title={apiError(state.error)} />;

  const data = state.data;
  const document = data.document;
  const editable = data.paper.status === 'DRAFT' || data.paper.status === 'RETURNED';
  const canEdit = editable && (can('etaInvoice') || can('etaSubmit'));
  // Sending needs three things this installation may not have. Say which one is missing rather than
  // showing a button that looks ready and fails, and never claim a document has been sent when it has not.
  const noCredentials = profile.data ? !profile.data.clientId || !profile.data.hasClientSecret : false;
  const noBridge = bridge.data ? !bridge.data.configured : false;
  const sendBlocked = noCredentials || noBridge;
  const payloadText = document ? JSON.stringify(document.payload, null, 2) : '';

  const attemptColumns: Column<EtaSubmission>[] = [
    { key: 'attempt', header: t('eta.attempt'), render: (r) => <span dir="ltr">#{r.attempt}</span> },
    { key: 'when', header: t('eta.when'), render: (r) => <DateText value={r.requestedAt} withTime /> },
    { key: 'environment', header: t('eta.environment'), render: (r) => (r.environment === 'production' ? t('eta.production') : t('eta.preproduction')) },
    { key: 'status', header: t('eta.httpStatus'), render: (r) => <span dir="ltr">{r.httpStatus ?? '—'}</span> },
    {
      key: 'outcome',
      header: t('eta.outcome'),
      render: (r) => <Badge tone={r.outcome === 'accepted' ? 'success' : r.outcome === 'rejected' ? 'danger' : 'neutral'}>{t(`eta.outcome.${r.outcome}`)}</Badge>,
    },
    { key: 'eta', header: t('eta.etaUuid'), render: (r) => <span dir="ltr">{r.etaUuid ?? r.errorCode ?? '—'}</span> },
    { key: 'message', header: t('eta.message'), render: (r) => r.errorMessage ?? '—' },
  ];

  return (
    <>
      <PageHeader
        title={t('eta.paperTitle')}
        subtitle={`${data.paper.number ?? t('common.draftNumber')} · ${data.paper.summary}`}
        actions={
          <Link className="btn btn--secondary" to={`/documents/${id}`}>
            {t('eta.backToPaper')}
          </Link>
        }
      />

      {!data.profileConfigured && (
        <EmptyState
          title={t('eta.notConfigured')}
          body={t('eta.notConfiguredBody')}
          action={can('etaSettings') ? <Link className="btn" to="/settings/e-invoicing">{t('eta.openSettings')}</Link> : undefined}
        />
      )}

      <Card title={t('eta.receiverTitle')}>
        <div className="eta__grid">
          <Select label={t('eta.receiverType')} value={receiver.type} onChange={(e) => setReceiver({ ...receiver, type: e.target.value as 'B' | 'P' | 'F' })} disabled={!canEdit}>
            <option value="B">{t('eta.receiverB')}</option>
            <option value="P">{t('eta.receiverP')}</option>
            <option value="F">{t('eta.receiverF')}</option>
          </Select>
          <Input label={t('eta.receiverId')} hint={t('eta.receiverIdHint')} value={receiver.id} onChange={(e) => setReceiver({ ...receiver, id: e.target.value })} maxLength={30} disabled={!canEdit} dir="ltr" error={errors['receiver.id']} />
          <Input label={t('eta.receiverName')} value={receiver.name} onChange={(e) => setReceiver({ ...receiver, name: e.target.value })} maxLength={200} disabled={!canEdit} error={errors['receiver.name']} />
          <DateField label={t('eta.invoiceDate')} value={receiver.invoiceDate} onChange={(iso) => setReceiver({ ...receiver, invoiceDate: iso })} disabled={!canEdit} error={errors.invoiceDate} />
          <Input label={t('eta.governate')} value={receiver.address.governate ?? ''} onChange={(e) => setReceiver({ ...receiver, address: { ...receiver.address, governate: e.target.value } })} maxLength={100} disabled={!canEdit} />
          <Input label={t('eta.regionCity')} value={receiver.address.regionCity ?? ''} onChange={(e) => setReceiver({ ...receiver, address: { ...receiver.address, regionCity: e.target.value } })} maxLength={100} disabled={!canEdit} />
          <Input label={t('eta.street')} value={receiver.address.street ?? ''} onChange={(e) => setReceiver({ ...receiver, address: { ...receiver.address, street: e.target.value } })} maxLength={200} disabled={!canEdit} />
          <Input label={t('eta.buildingNumber')} value={receiver.address.buildingNumber ?? ''} onChange={(e) => setReceiver({ ...receiver, address: { ...receiver.address, buildingNumber: e.target.value } })} maxLength={50} disabled={!canEdit} />
          <Input label={t('eta.postalCode')} value={receiver.address.postalCode ?? ''} onChange={(e) => setReceiver({ ...receiver, address: { ...receiver.address, postalCode: e.target.value } })} maxLength={20} disabled={!canEdit} dir="ltr" />
        </div>
        <Textarea label={t('eta.paymentTerms')} value={receiver.paymentTerms} onChange={(e) => setReceiver({ ...receiver, paymentTerms: e.target.value })} maxLength={500} disabled={!canEdit} rows={2} />
      </Card>

      <Card title={t('eta.linesTitle')}>
        <p className="eta__hint">{t('eta.linesHint', { amount: data.paper.amount ?? '—' })}</p>
        <div className="eta__lines">
          {lines.map((line, index) => (
            <div className="eta__line" key={index}>
              <Input label={t('eta.lineDescription')} value={line.description} onChange={(e) => setLines(lines.map((l, i) => (i === index ? { ...l, description: e.target.value } : l)))} maxLength={500} disabled={!canEdit} />
              <Input label={t('eta.itemCode')} value={line.itemCode} onChange={(e) => setLines(lines.map((l, i) => (i === index ? { ...l, itemCode: e.target.value } : l)))} maxLength={100} disabled={!canEdit} dir="ltr" />
              <Select label={t('eta.itemType')} value={line.itemType} onChange={(e) => setLines(lines.map((l, i) => (i === index ? { ...l, itemType: e.target.value as 'EGS' | 'GS1' } : l)))} disabled={!canEdit}>
                <option value="EGS">EGS</option>
                <option value="GS1">GS1</option>
              </Select>
              <Input label={t('eta.unitType')} value={line.unitType} onChange={(e) => setLines(lines.map((l, i) => (i === index ? { ...l, unitType: e.target.value } : l)))} maxLength={10} disabled={!canEdit} dir="ltr" />
              <Input label={t('eta.quantity')} value={line.quantity} onChange={(e) => setLines(lines.map((l, i) => (i === index ? { ...l, quantity: e.target.value } : l)))} inputMode="decimal" disabled={!canEdit} dir="ltr" />
              <Input label={t('eta.unitPrice')} value={line.unitPrice} onChange={(e) => setLines(lines.map((l, i) => (i === index ? { ...l, unitPrice: e.target.value } : l)))} inputMode="decimal" disabled={!canEdit} dir="ltr" />
              <Input label={t('eta.discountRate')} value={line.discountRate} onChange={(e) => setLines(lines.map((l, i) => (i === index ? { ...l, discountRate: e.target.value } : l)))} inputMode="decimal" disabled={!canEdit} dir="ltr" />
              <Select label={t('eta.taxLabel')} value={line.taxKey} onChange={(e) => setLines(lines.map((l, i) => (i === index ? { ...l, taxKey: e.target.value } : l)))} disabled={!canEdit}>
                <option value="">{t('eta.chooseTax')}</option>
                {(codes.data ?? []).filter((c) => c.active).map((c) => (
                  <option key={`${c.code}|${c.subtype}`} value={`${c.code}|${c.subtype}`}>
                    {c.code}
                    {c.subtype ? ` / ${c.subtype}` : ''} · {Number(c.rate).toFixed(2)}%
                  </option>
                ))}
              </Select>
              {canEdit && lines.length > 1 && (
                <Button variant="ghost" size="sm" onClick={() => setLines(lines.filter((_, i) => i !== index))}>
                  {t('common.delete')}
                </Button>
              )}
            </div>
          ))}
        </div>
        {canEdit && (
          <div className="eta__actions">
            <Button variant="secondary" size="sm" onClick={() => setLines([...lines, { ...EMPTY_LINE }])}>
              {t('eta.addLine')}
            </Button>
          </div>
        )}
      </Card>

      {canEdit && (
        <Card>
          <div className="eta__actions">
            <Button variant="secondary" loading={save.isPending} onClick={() => save.mutate()}>
              {t('eta.saveData')}
            </Button>
            <Button loading={generate.isPending} onClick={() => generate.mutate()}>
              {t('eta.generate')}
            </Button>
            <span className="eta__hint">{t('eta.generateHint')}</span>
          </div>
        </Card>
      )}

      <Card title={t('eta.previewTitle')}>
        {!document ? (
          <EmptyState title={t('eta.noDocument')} body={t('eta.noDocumentBody')} />
        ) : (
          <>
            <div className="eta__facts">
              <span>
                <em>{t('eta.status')}</em>
                <Badge tone={document.status === 'accepted' ? 'success' : document.status === 'rejected' || document.status === 'failed' ? 'danger' : 'neutral'}>
                  {t(`eta.documentStatus.${document.status}`, { defaultValue: document.status })}
                </Badge>
              </span>
              <span>
                <em>{t('eta.environment')}</em>
                {document.environment === 'production' ? t('eta.production') : t('eta.preproduction')}
              </span>
              <span>
                <em>{t('eta.hash')}</em>
                <code dir="ltr">{document.canonicalHash?.slice(0, 16) ?? '—'}…</code>
              </span>
              <span>
                <em>{t('eta.etaUuid')}</em>
                <code dir="ltr">{document.etaUuid ?? '—'}</code>
              </span>
              <span>
                <em>{t('eta.qr')}</em>
                {document.qr.status === 'ready' ? <code dir="ltr">{document.qr.value}</code> : <span className="eta__pending">{t(`eta.qrReason.${document.qr.code}`, { defaultValue: document.qr.reason })}</span>}
              </span>
            </div>
            <pre className="eta__json" dir="ltr">
              {payloadText}
            </pre>
            <div className="eta__actions">
              <Button
                variant="secondary"
                loading={sign.isPending}
                disabled={!can('etaSubmit') || document.status !== 'generated' || sendBlocked}
                onClick={() => sign.mutate()}
              >
                {t('eta.sign')}
              </Button>
              <Button
                loading={submit.isPending}
                disabled={!can('etaSubmit') || !document.signed || document.status === 'accepted' || sendBlocked}
                onClick={() => submit.mutate()}
              >
                {t('eta.submit')}
              </Button>
              {can('etaSubmit') && noCredentials && <span className="eta__pending">{t('eta.noCredentials')}</span>}
              {can('etaSubmit') && !noCredentials && noBridge && <span className="eta__pending">{t('eta.noBridge')}</span>}
              {can('etaSubmit') && !sendBlocked && document.status === 'generated' && !document.signed && (
                <span className="eta__hint">{t('eta.notSignedYet')}</span>
              )}
              {can('etaSubmit') && !sendBlocked && bridge.data?.configured && <span className="eta__hint">{t('eta.bridgeReady')}</span>}
            </div>
          </>
        )}
      </Card>

      {can('etaInvoice') && (
        <Card title={t('eta.attemptsTitle')}>
          <p className="eta__hint">{t('eta.attemptsHint')}</p>
          {attempts.data && attempts.data.length > 0 ? (
            <Table columns={attemptColumns} rows={attempts.data} rowKey={(r) => String(r.attempt)} />
          ) : (
            <EmptyState title={t('eta.noAttempts')} body={t('eta.noAttemptsBody')} />
          )}
        </Card>
      )}

      <p className="eta__hint">
        {t('eta.legal')}
      </p>
    </>
  );
}
