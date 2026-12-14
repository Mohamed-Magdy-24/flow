import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, Dialog, Textarea, useToast } from '../../design-system/components';
import { api } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import type { AccessRequestItem } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';

function Checks({ items, value, onChange }: { items: { key: string; label: string }[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-2)' }}>
      {items.map((i) => (
        <label key={i.key} style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
          <input type="checkbox" checked={value.includes(i.key)} onChange={(e) => onChange(e.target.checked ? [...value, i.key] : value.filter((x) => x !== i.key))} />
          {i.label}
        </label>
      ))}
    </div>
  );
}

/** The account-page card where anyone asks for roles, factories, document types or capabilities. */
export function RequestAccessCard() {
  const { t, i18n } = useTranslation();
  const { profile } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const ar = i18n.language === 'ar';
  const mine = useQuery({ queryKey: ['access-requests-mine'], queryFn: queries.myAccessRequests });
  const options = useQuery({ queryKey: ['access-request-options'], queryFn: queries.accessRequestOptions });
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [roleCodes, setRoleCodes] = useState<string[]>([]);
  const [typeCodes, setTypeCodes] = useState<string[]>([]);
  const [siteIds, setSiteIds] = useState<string[]>([]);
  const [capabilityKeys, setCapabilityKeys] = useState<string[]>([]);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['access-requests-mine'] });
    await queryClient.invalidateQueries({ queryKey: ['me'] });
  };
  const submit = useMutation({
    mutationFn: () => api('/access-requests', { method: 'POST', body: { reason: reason.trim(), roleCodes, typeCodes, siteIds, capabilityKeys } }),
    onSuccess: async () => { setOpen(false); setReason(''); setRoleCodes([]); setTypeCodes([]); setSiteIds([]); setCapabilityKeys([]); toast('success', t('req.sent')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const cancel = useMutation({
    mutationFn: (id: string) => api(`/access-requests/${id}/cancel`, { method: 'POST' }),
    onSuccess: async () => { toast('success', t('req.cancelled')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });

  const opt = options.data;
  const items = mine.data?.items ?? [];
  const pendingReq = items.find((x) => x.status === 'pending');
  const history = items.filter((x) => x.status !== 'pending');
  const typeLabel = (code: string) => t(`docTypes.${code}`, { defaultValue: opt?.types.find((x) => x.code === code)?.[ar ? 'nameAr' : 'nameEn'] ?? code });
  const siteLabel = (id: string) => opt?.sites.find((s) => s.id === id)?.code ?? id;
  const chosen = roleCodes.length + typeCodes.length + siteIds.length + capabilityKeys.length;
  // The domain refuses to grant documents.create without a type: a rule that grants create and names no
  // type grants nothing, and the approval rolls back. Offering the tick on its own let a person send a
  // request that could never be approved, so the request cannot leave in that state.
  const createNeedsType = capabilityKeys.includes('documents.create') && typeCodes.length === 0;

  const asked = (r: AccessRequestItem) => (
    <div style={{ display: 'flex', gap: 'var(--space-1)', flexWrap: 'wrap' }}>
      {r.roleCodes.map((x) => <Badge key={x} tone="neutral">{t(`roles.${x}`, { defaultValue: x })}</Badge>)}
      {r.typeCodes.map((x) => <Badge key={x} tone="neutral">{typeLabel(x)}</Badge>)}
      {r.siteIds.map((x) => <Badge key={x} tone="neutral">{siteLabel(x)}</Badge>)}
      {r.capabilityKeys.map((x) => <Badge key={x} tone="neutral">{t(`capabilities.name.${x}`, { defaultValue: x })}</Badge>)}
    </div>
  );

  return (
    <Card>
      <h3 className="card__title">{t('req.requestTitle')}</h3>
      {pendingReq && (
        <div style={{ display: 'grid', gap: 'var(--space-2)', marginBlockEnd: 'var(--space-3)' }}>
          <Badge tone="warning">{t('req.pending')}</Badge>
          {asked(pendingReq)}
          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>{pendingReq.reason}</div>
          <div><Button variant="ghost" size="sm" loading={cancel.isPending} onClick={() => cancel.mutate(pendingReq.id)}>{t('req.cancel')}</Button></div>
        </div>
      )}
      {!pendingReq && (
        <div><Button variant="secondary" size="sm" onClick={() => setOpen(true)}>{t('req.request')}</Button></div>
      )}
      {history.length > 0 && (
        <div style={{ marginBlockStart: 'var(--space-3)', display: 'grid', gap: 'var(--space-2)' }}>
          <div className="field__label">{t('req.history')}</div>
          {history.slice(0, 5).map((r) => (
            <div key={r.id} style={{ display: 'grid', gap: 'var(--space-1)' }}>
              <span style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
                <Badge tone={r.status === 'approved' ? 'success' : r.status === 'rejected' ? 'danger' : 'neutral'}>{t(`req.${r.status === 'cancelled' ? 'withdrawn' : r.status}`)}</Badge>
                {r.decidedByName && <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>{t('req.decidedBy', { name: r.decidedByName })}</span>}
              </span>
              {r.decisionNote && <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>{r.decisionNote}</span>}
            </div>
          ))}
        </div>
      )}
      {open && opt && (
        <Dialog
          title={t('req.requestTitle')}
          onClose={() => setOpen(false)}
          actions={
            <>
              <Button variant="ghost" onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
              <Button disabled={reason.trim().length < 3 || chosen === 0 || createNeedsType} loading={submit.isPending} onClick={() => submit.mutate()}>{t('req.send')}</Button>
            </>
          }
        >
          <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
            <Textarea label={t('req.reason')} hint={t('req.reasonHint')} value={reason} onChange={(e) => setReason(e.target.value)} minLength={3} maxLength={500} required />
            <div>
              <div className="field__label" style={{ marginBottom: 'var(--space-2)' }}>{t('req.roles')}</div>
              {/* What a person may ask for is what a rule may grant them, not what they already hold,
                  so the screen offers the list and the server decides. */}
              <Checks items={opt.roles.map((r) => ({ key: r, label: t(`roles.${r}`, { defaultValue: r }) }))} value={roleCodes} onChange={setRoleCodes} />
            </div>
            <div>
              <div className="field__label" style={{ marginBottom: 'var(--space-2)' }}>{t('req.types')}</div>
              <Checks items={opt.types.filter((x) => !(profile?.typeCodes ?? []).includes(x.code)).map((x) => ({ key: x.code, label: typeLabel(x.code) }))} value={typeCodes} onChange={setTypeCodes} />
            </div>
            <div>
              <div className="field__label" style={{ marginBottom: 'var(--space-2)' }}>{t('req.sites')}</div>
              <Checks items={opt.sites.filter((s) => !(profile?.sites ?? []).some((x) => x.id === s.id)).map((s) => ({ key: s.id, label: `${s.code} · ${ar ? s.nameAr : s.nameEn}` }))} value={siteIds} onChange={setSiteIds} />
            </div>
            <div>
              <div className="field__label" style={{ marginBottom: 'var(--space-2)' }}>{t('req.caps')}</div>
              {/* documents.create is not offered: no approval of it can succeed, because the grant it builds
                  cannot name the type it creates in. Create comes with a document type, which this dialog
                  already lets a person ask for - so offering the tick would be a control that cannot succeed,
                  and a person would only find out when an admin tried to grant it. It stays in the capability
                  table, where the permission system reads it. */}
              <Checks
                items={(opt.capabilities ?? [])
                  .filter((c) => c.key !== 'documents.create')
                  .map((c) => ({ key: c.key, label: t(`capabilities.name.${c.key}`, { defaultValue: c.key }) }))}
                value={capabilityKeys}
                onChange={setCapabilityKeys}
              />
            </div>
            {chosen === 0 && <div className="field__hint">{t('req.nothingChosen')}</div>}
            {createNeedsType && <div className="field__hint" role="status" data-create-needs-type="true">{t('req.createNeedsType')}</div>}
          </div>
        </Dialog>
      )}
    </Card>
  );
}
