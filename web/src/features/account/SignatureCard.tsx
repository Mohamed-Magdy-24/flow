import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, QueryError, SkeletonRows, useToast } from '../../design-system/components';
import { fetchBlobUrl } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import type { MySignature } from '../../shared/api/types';
import { useApiError } from '../../shared/hooks/useApiError';
import { DEFAULT_SIGNATURE_MAX_BYTES, SignaturePad, type SignatureValue } from '../documents/SignaturePad';
import './SignatureCard.css';

/** The extracted signature itself, on paper white — the photo it came from is never shown. */
function SignatureThumbnail({ signature }: { signature: MySignature }) {
  const image = useQuery({
    queryKey: ['my-signature-image', signature.id],
    queryFn: () => fetchBlobUrl(`/me/signatures/${encodeURIComponent(signature.id)}/image`),
    staleTime: 60_000,
  });
  if (!image.data) return <span className="signature-card__thumb signature-card__thumb--empty" aria-hidden="true" />;
  return <img className="signature-card__thumb" src={image.data} alt={signature.label} />;
}

/**
 * The signatures this account signs with. Several may be kept — a formal one, a quick one —
 * and the person chooses which is active; every approval carries the active signature, stamped
 * with their name and Flow ID. A signature is drawn, or extracted from a photograph of one
 * written on paper; only the extracted signature is stored, never the photograph.
 */
export function SignatureCard() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<SignatureValue | null>(null);
  const [label, setLabel] = useState('');
  const [activateOnAdd, setActivateOnAdd] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameLabel, setRenameLabel] = useState('');
  const [replacing, setReplacing] = useState<MySignature | null>(null);
  const signatures = useQuery({ queryKey: ['my-signatures'], queryFn: queries.mySignatures });

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['my-signatures'] });
    await queryClient.invalidateQueries({ queryKey: ['my-signature'] });
    await queryClient.invalidateQueries({ queryKey: ['my-signature-image'] });
    // The approve dialog on an open paper reads whether a signature is on file.
    await queryClient.invalidateQueries({ queryKey: ['document'] });
  };
  const add = useMutation({
    mutationFn: () =>
      replacing
        ? queries.updateMySignature(replacing.id, { signature: draft! })
        : queries.addMySignature({
            ...draft!,
            ...(label.trim() ? { label: label.trim() } : {}),
            activate: activateOnAdd,
          }),
    onSuccess: async () => {
      setDraft(null);
      setLabel('');
      setReplacing(null);
      toast('success', t('account.signatureSaved'));
      await refresh();
    },
    onError: (e) => toast('error', apiError(e)),
  });
  const rename = useMutation({
    mutationFn: (id: string) => queries.updateMySignature(id, { label: renameLabel.trim() }),
    onSuccess: async () => {
      setRenamingId(null);
      toast('success', t('account.signatureSaved'));
      await refresh();
    },
    onError: (e) => toast('error', apiError(e)),
  });
  const activate = useMutation({
    mutationFn: (id: string) => queries.activateMySignature(id),
    onSuccess: async () => { toast('success', t('account.signatureActivated')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => queries.removeMySignature(id),
    onSuccess: async () => {
      setConfirmDeleteId(null);
      toast('success', t('account.signatureRemoved'));
      await refresh();
    },
    onError: (e) => toast('error', apiError(e)),
  });

  // The active signature first: it is the one approvals are using right now.
  const items = [...(signatures.data?.items ?? [])].sort((a, b) => Number(b.isActive) - Number(a.isActive));
  const busy = add.isPending || activate.isPending || remove.isPending || rename.isPending;

  return (
    <Card>
      <h3 className="card__title">{t('account.signatureTitle')}</h3>
      <p className="signature-card__body">{t('account.signatureBody')}</p>

      {signatures.isLoading ? (
        <SkeletonRows rows={2} label={t('common.loading')} />
      ) : signatures.isError ? (
        <QueryError onRetry={() => { void signatures.refetch(); }} />
      ) : items.length === 0 ? (
        <p className="signature-card__hint">{t('account.signatureNone')}</p>
      ) : (
        <ul className="signature-card__list">
          {items.map((signature) => (
            <li key={signature.id} className={`signature-card__item${signature.isActive ? ' is-active' : ''}`}>
              <SignatureThumbnail signature={signature} />
              <div className="signature-card__meta">
                <span className="signature-card__name">
                  {signature.label || t('account.signatureUnnamed')}
                  {signature.isActive && <Badge tone="success">{t('account.signatureActive')}</Badge>}
                </span>
                <span className="signature-card__hint">
                  {signature.isActive
                    ? t('account.signatureOnFile')
                    : signature.createdAt
                      ? t('account.signatureAddedOn', {
                          date: new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' }).format(new Date(signature.createdAt)),
                        })
                      : t('account.signatureNotActive')}
                </span>
              </div>
              <div className="signature-card__item-actions">
                {renamingId === signature.id ? (
                  <>
                    <input
                      className="field__control"
                      aria-label={t('account.signatureLabel')}
                      value={renameLabel}
                      maxLength={60}
                      onChange={(e) => setRenameLabel(e.target.value)}
                    />
                    <Button variant="secondary" size="sm" disabled={busy || !renameLabel.trim()} loading={rename.isPending} onClick={() => rename.mutate(signature.id)}>
                      {t('common.save')}
                    </Button>
                    <Button variant="ghost" size="sm" disabled={busy} onClick={() => setRenamingId(null)}>
                      {t('common.cancel')}
                    </Button>
                  </>
                ) : (
                  <>
                    <Button variant="ghost" size="sm" disabled={busy} onClick={() => { setRenamingId(signature.id); setRenameLabel(signature.label); }}>
                      {t('account.signatureRename')}
                    </Button>
                    <Button variant="ghost" size="sm" disabled={busy} onClick={() => { setReplacing(signature); setDraft(null); }}>
                      {t('account.signatureReplace')}
                    </Button>
                  </>
                )}
                {!signature.isActive && (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busy}
                    loading={activate.isPending && activate.variables === signature.id}
                    onClick={() => activate.mutate(signature.id)}
                  >
                    {t('account.signatureActivate')}
                  </Button>
                )}
                {confirmDeleteId === signature.id ? (
                  <>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={busy}
                      loading={remove.isPending && remove.variables === signature.id}
                      onClick={() => remove.mutate(signature.id)}
                    >
                      {t('account.signatureDeleteConfirm')}
                    </Button>
                    <Button variant="ghost" size="sm" disabled={busy} onClick={() => setConfirmDeleteId(null)}>
                      {t('common.cancel')}
                    </Button>
                  </>
                ) : (
                  <Button variant="ghost" size="sm" disabled={busy} onClick={() => setConfirmDeleteId(signature.id)}>
                    {t('account.signatureRemove')}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="signature-card__add">
        <h4 className="signature-card__add-title">{replacing ? t('account.signatureReplaceTitle', { label: replacing.label }) : t('account.signatureAddTitle')}</h4>
        <SignaturePad value={draft} onChange={setDraft} maxBytes={DEFAULT_SIGNATURE_MAX_BYTES} />
        {!replacing && (<>
        <label className="signature-card__field">
          <span className="field__label">{t('account.signatureLabel')}</span>
          <input
            className="field__control"
            value={label}
            maxLength={60}
            placeholder={t('account.signatureLabelPlaceholder')}
            onChange={(e) => setLabel(e.target.value)}
          />
        </label>
        <label className="signature-card__activate">
          <input type="checkbox" checked={activateOnAdd} onChange={(e) => setActivateOnAdd(e.target.checked)} />
          <span>{t('account.signatureActivateOnAdd')}</span>
        </label>
        </>)}
        <div className="signature-card__actions">
          <Button disabled={!draft} loading={add.isPending} onClick={() => add.mutate()}>
            {replacing ? t('account.signatureReplace') : t('account.signatureSave')}
          </Button>
          {replacing && (
            <Button variant="ghost" disabled={busy} onClick={() => { setReplacing(null); setDraft(null); }}>
              {t('common.cancel')}
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
