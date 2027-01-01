import { Button, Card, QueryError, SkeletonRows } from '../../design-system/components';
import { AccessRequestDialog } from './AccessRequestParts';
import { AccessRequestHistory, CancelAccessRequestDialog, PendingAccessRequest } from './RequestAccessViews';
import { useRequestAccessCard } from './useRequestAccessCard';

export function RequestAccessCard() {
  const state = useRequestAccessCard();
  const { t } = state;
  const opt = state.options.data;
  if (state.mine.isError || state.options.isError) {
    return (
      <Card>
        <h3 className="card__title">{t('req.requestTitle')}</h3>
        <QueryError onRetry={() => { void state.mine.refetch(); void state.options.refetch(); }} />
      </Card>
    );
  }
  if (state.mine.isLoading || state.options.isLoading) {
    return (
      <Card>
        <h3 className="card__title">{t('req.requestTitle')}</h3>
        <SkeletonRows label={t('common.loading')} />
      </Card>
    );
  }
  return (
    <Card>
      <h3 className="card__title">{t('req.requestTitle')}</h3>
      <PendingAccessRequest state={state} />
      {!state.pendingReq && <div><Button variant="secondary" size="sm" onClick={() => state.setOpen(true)}>{t('req.request')}</Button></div>}
      <AccessRequestHistory state={state} />
      <AccessRequestDialog
        open={state.open} opt={opt} ar={state.ar}
        profileTypeCodes={state.profile?.typeCodes ?? []}
        profileSiteIds={(state.profile?.sites ?? []).map((site) => site.id)}
        reason={state.reason} setReason={state.setReason} refusal={state.submitError ?? undefined}
        roleCodes={state.roleCodes} setRoleCodes={state.setRoleCodes}
        typeCodes={state.typeCodes} setTypeCodes={state.setTypeCodes}
        siteIds={state.siteIds} setSiteIds={state.setSiteIds}
        capabilityKeys={state.capabilityKeys} setCapabilityKeys={state.setCapabilityKeys}
        chosen={state.chosen} createNeedsType={state.createNeedsType}
        pending={state.submit.isPending}
        confirming={state.confirmingSend}
        onClose={state.closeDialog} onSubmit={state.requestSend}
        onConfirm={state.confirmSend} onBack={() => state.setConfirmingSend(false)}
      />
      <CancelAccessRequestDialog state={state} />
    </Card>
  );
}
