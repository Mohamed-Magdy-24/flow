import type { PayloadDto } from '../../shared/payload';
import type { MySignature } from '../../shared/api/types';
import { Badge, Button, QueryError, SkeletonRows } from '../../design-system/components';
import { DEFAULT_SIGNATURE_MAX_BYTES, SignaturePad } from '../documents/SignaturePad';
import { SignatureThumbnail } from './SignatureCard/SignatureThumbnail';

export function SignatureList({ state }: { state: PayloadDto }) {
  const { t } = state;
  if (state.signatures.isLoading) return <SkeletonRows rows={2} label={t('common.loading')} />;
  if (state.signatures.isError) return <QueryError onRetry={() => { void state.signatures.refetch(); }} />;
  if (state.items.length === 0) return <p className="signature-card__hint">{t('account.signatureNone')}</p>;
  return (
    <ul className="signature-card__list">
      {state.items.map((signature: MySignature) => (
        <SignatureRow key={signature.id} signature={signature} state={state} />
      ))}
    </ul>
  );
}

export function SignatureEditor({ state }: { state: PayloadDto }) {
  const { t } = state;
  return (
    <div className="signature-card__add">
      <h4 className="signature-card__add-title">
        {state.replacing ? t('account.signatureReplaceTitle', { label: state.replacing.label }) : t('account.signatureAddTitle')}
      </h4>
      <SignaturePad value={state.draft} onChange={state.setDraft} maxBytes={DEFAULT_SIGNATURE_MAX_BYTES} />
      {!state.replacing && (
        <>
          <label className="signature-card__field">
            <span className="field__label">{t('account.signatureLabel')}</span>
            <input className="field__control" value={state.label} maxLength={60}
              placeholder={t('account.signatureLabelPlaceholder')}
              onChange={(event) => state.setLabel(event.target.value)} />
          </label>
          <label className="signature-card__activate">
            <input type="checkbox" checked={state.activateOnAdd}
              onChange={(event) => state.setActivateOnAdd(event.target.checked)} />
            <span>{t('account.signatureActivateOnAdd')}</span>
          </label>
        </>
      )}
      <div className="signature-card__actions">
        <Button disabled={!state.draft} loading={state.add.isPending} onClick={() => state.add.mutate()}>
          {state.replacing ? t('account.signatureReplace') : t('account.signatureSave')}
        </Button>
        {state.replacing && (
          <Button variant="ghost" disabled={state.busy}
            onClick={() => { state.setReplacing(null); state.setDraft(null); }}>{t('common.cancel')}</Button>
        )}
      </div>
    </div>
  );
}

function SignatureRow({ signature, state }: { signature: MySignature; state: PayloadDto }) {
  return (
    <li className={`signature-card__item${signature.isActive ? ' is-active' : ''}`}>
      <SignatureThumbnail signature={signature} />
      <SignatureMeta signature={signature} state={state} />
      <SignatureActions signature={signature} state={state} />
    </li>
  );
}

function SignatureMeta({ signature, state }: { signature: MySignature; state: PayloadDto }) {
  const { t, i18n } = state;
  return (
    <div className="signature-card__meta">
      <span className="signature-card__name">
        {signature.label || t('account.signatureUnnamed')}
        {signature.isActive && <Badge tone="success">{t('account.signatureActive')}</Badge>}
      </span>
      <span className="signature-card__hint">
        {signature.isActive ? t('account.signatureOnFile') :
          signature.createdAt
            ? t('account.signatureAddedOn', { date: new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' }).format(new Date(signature.createdAt)) })
            : t('account.signatureNotActive')}
      </span>
    </div>
  );
}

function SignatureActions({ signature, state }: { signature: MySignature; state: PayloadDto }) {
  const { t } = state;
  return (
    <div className="signature-card__item-actions">
      {state.renamingId === signature.id ? (
        <>
          <input className="field__control" aria-label={t('account.signatureLabel')}
            value={state.renameLabel} maxLength={60}
            onChange={(event) => state.setRenameLabel(event.target.value)} />
          <Button variant="secondary" size="sm" disabled={state.busy || !state.renameLabel.trim()}
            loading={state.rename.isPending} onClick={() => state.rename.mutate(signature.id)}>{t('common.save')}</Button>
          <Button variant="ghost" size="sm" disabled={state.busy}
            onClick={() => state.setRenamingId(null)}>{t('common.cancel')}</Button>
        </>
      ) : (
        <>
          <Button variant="ghost" size="sm" disabled={state.busy}
            onClick={() => { state.setRenamingId(signature.id); state.setRenameLabel(signature.label); }}>{t('account.signatureRename')}</Button>
          <Button variant="ghost" size="sm" disabled={state.busy}
            onClick={() => { state.setReplacing(signature); state.setDraft(null); }}>{t('account.signatureReplace')}</Button>
        </>
      )}
      {!signature.isActive && (
        <Button variant="secondary" size="sm" disabled={state.busy}
          loading={state.activate.isPending && state.activate.variables === signature.id}
          onClick={() => state.activate.mutate(signature.id)}>{t('account.signatureActivate')}</Button>
      )}
      {state.confirmDeleteId === signature.id ? (
        <>
          <Button variant="danger" size="sm" disabled={state.busy}
            loading={state.remove.isPending && state.remove.variables === signature.id}
            onClick={() => state.remove.mutate(signature.id)}>{t('account.signatureDeleteConfirm')}</Button>
          <Button variant="ghost" size="sm" disabled={state.busy}
            onClick={() => state.setConfirmDeleteId(null)}>{t('common.cancel')}</Button>
        </>
      ) : (
        <Button variant="ghost" size="sm" disabled={state.busy}
          onClick={() => state.setConfirmDeleteId(signature.id)}>{t('account.signatureRemove')}</Button>
      )}
    </div>
  );
}
