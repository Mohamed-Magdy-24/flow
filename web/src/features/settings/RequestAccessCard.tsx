import { Badge, Button, Card } from '../../design-system/components';
import type { AccessRequestItem } from '../../shared/api/types';
import { AccessRequestDialog } from './AccessRequestParts';
import { useRequestAccessCard } from './useRequestAccessCard';

export function RequestAccessCard() {
  const state = useRequestAccessCard();
  const { t } = state;
  const opt = state.options.data;
  const typeLabel = (code: string) => t(`docTypes.${code}`, {
    defaultValue: opt?.types.find((item) => item.code === code)?.[state.ar ? 'nameAr' : 'nameEn'] ?? code,
  });
  const siteLabel = (id: string) => opt?.sites.find((site) => site.id === id)?.code ?? id;
  const asked = (request: AccessRequestItem) => (
    <div style={{ display: 'flex', gap: 'var(--space-1)', flexWrap: 'wrap' }}>
      {request.roleCodes.map((code) => <Badge key={code} tone="neutral">{t(`roles.${code}`, { defaultValue: code })}</Badge>)}
      {request.typeCodes.map((code) => <Badge key={code} tone="neutral">{typeLabel(code)}</Badge>)}
      {request.siteIds.map((id) => <Badge key={id} tone="neutral">{siteLabel(id)}</Badge>)}
      {request.capabilityKeys.map((key) => <Badge key={key} tone="neutral">{t(`capabilities.name.${key}`, { defaultValue: key })}</Badge>)}
    </div>
  );
  return (
    <Card>
      <h3 className="card__title">{t('req.requestTitle')}</h3>
      {state.pendingReq && (
        <div style={{ display: 'grid', gap: 'var(--space-2)', marginBlockEnd: 'var(--space-3)' }}>
          <Badge tone="warning">{t('req.pending')}</Badge>
          {asked(state.pendingReq)}
          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>{state.pendingReq.reason}</div>
          <div><Button variant="ghost" size="sm" loading={state.cancel.isPending} onClick={() => state.cancel.mutate(state.pendingReq!.id)}>{t('req.cancel')}</Button></div>
        </div>
      )}
      {!state.pendingReq && <div><Button variant="secondary" size="sm" onClick={() => state.setOpen(true)}>{t('req.request')}</Button></div>}
      {state.history.length > 0 && (
        <div style={{ marginBlockStart: 'var(--space-3)', display: 'grid', gap: 'var(--space-2)' }}>
          <div className="field__label">{t('req.history')}</div>
          {state.history.slice(0, 5).map((request) => (
            <div key={request.id} style={{ display: 'grid', gap: 'var(--space-1)' }}>
              <span style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
                <Badge tone={request.status === 'approved' ? 'success' : request.status === 'rejected' ? 'danger' : 'neutral'}>
                  {t(`req.${request.status === 'cancelled' ? 'withdrawn' : request.status}`)}
                </Badge>
                {request.decidedByName && <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>{t('req.decidedBy', { name: request.decidedByName })}</span>}
              </span>
              {request.decisionNote && <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>{request.decisionNote}</span>}
            </div>
          ))}
        </div>
      )}
      <AccessRequestDialog
        open={state.open} opt={opt} ar={state.ar}
        profileTypeCodes={state.profile?.typeCodes ?? []}
        profileSiteIds={(state.profile?.sites ?? []).map((site) => site.id)}
        reason={state.reason} setReason={state.setReason}
        roleCodes={state.roleCodes} setRoleCodes={state.setRoleCodes}
        typeCodes={state.typeCodes} setTypeCodes={state.setTypeCodes}
        siteIds={state.siteIds} setSiteIds={state.setSiteIds}
        capabilityKeys={state.capabilityKeys} setCapabilityKeys={state.setCapabilityKeys}
        chosen={state.chosen} createNeedsType={state.createNeedsType}
        pending={state.submit.isPending}
        onClose={() => state.setOpen(false)} onSubmit={() => state.submit.mutate()}
      />
    </Card>
  );
}
