import { Badge, Button, Dialog } from '../../design-system/components';
import type { AccessRequestItem } from '../../shared/api/types';
import { accessRequestStatusKey, accessRequestStatusTone } from './accessRequestGrant';
import type { useRequestAccessCard } from './useRequestAccessCard';

type RequestAccessState = ReturnType<typeof useRequestAccessCard>;

/** What was asked for, as badges: roles, paper types, factories, capabilities. */
export function RequestedAccessBadges({ state, request }: { state: RequestAccessState; request: AccessRequestItem }) {
  const { t } = state;
  const opt = state.options.data;
  const typeLabel = (code: string) => t(`docTypes.${code}`, {
    defaultValue: opt?.types.find((item) => item.code === code)?.[state.ar ? 'nameAr' : 'nameEn'] ?? code,
  });
  const siteLabel = (id: string) => opt?.sites.find((site) => site.id === id)?.code ?? id;
  return (
    <div style={{ display: 'flex', gap: 'var(--space-1)', flexWrap: 'wrap' }}>
      {request.roleCodes.map((code) => <Badge key={code} tone="neutral">{t(`roles.${code}`, { defaultValue: code })}</Badge>)}
      {request.typeCodes.map((code) => <Badge key={code} tone="neutral">{typeLabel(code)}</Badge>)}
      {request.siteIds.map((id) => <Badge key={id} tone="neutral">{siteLabel(id)}</Badge>)}
      {request.capabilityKeys.map((key) => <Badge key={key} tone="neutral">{t(`capabilities.name.${key}`, { defaultValue: key })}</Badge>)}
    </div>
  );
}

export function PendingAccessRequest({ state }: { state: RequestAccessState }) {
  const { t, pendingReq } = state;
  if (!pendingReq) return null;
  return (
    <div style={{ display: 'grid', gap: 'var(--space-2)', marginBlockEnd: 'var(--space-3)' }}>
      <Badge tone="warning">{t('req.pending')}</Badge>
      <RequestedAccessBadges state={state} request={pendingReq} />
      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>{pendingReq.reason}</div>
      <div><Button variant="ghost" size="sm" disabled={state.cancel.isPending} loading={state.cancel.isPending} onClick={state.requestCancel}>{t('req.cancel')}</Button></div>
    </div>
  );
}

export function AccessRequestHistory({ state }: { state: RequestAccessState }) {
  const { t } = state;
  if (state.history.length === 0) return null;
  return (
    <div style={{ marginBlockStart: 'var(--space-3)', display: 'grid', gap: 'var(--space-2)' }}>
      <div className="field__label">{t('req.history')}</div>
      {state.history.slice(0, 5).map((request) => (
        <div key={request.id} style={{ display: 'grid', gap: 'var(--space-1)' }}>
          <span style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
            <Badge tone={accessRequestStatusTone(request.status)}>
              {accessRequestStatusKey(request.status) ? t(accessRequestStatusKey(request.status)!) : request.status || '-'}
            </Badge>
            {request.decidedByName && <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>{t('req.decidedBy', { name: request.decidedByName })}</span>}
          </span>
          {request.decisionNote && <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>{request.decisionNote}</span>}
        </div>
      ))}
    </div>
  );
}

export function CancelAccessRequestDialog({ state }: { state: RequestAccessState }) {
  const { t } = state;
  if (!state.confirmingCancel || !state.pendingReq) return null;
  return (
    <Dialog
      title={t('req.cancel')}
      onClose={() => { if (!state.cancel.isPending) state.setConfirmingCancel(false); }}
      actions={<>
        <Button variant="ghost" disabled={state.cancel.isPending} onClick={() => state.setConfirmingCancel(false)}>{t('common.cancel')}</Button>
        <Button loading={state.cancel.isPending} onClick={state.confirmCancel}>{t('common.confirm')}</Button>
      </>}
    >
      <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>{state.pendingReq.reason}</div>
    </Dialog>
  );
}
