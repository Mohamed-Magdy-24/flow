import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, useToast } from '../../design-system/components';
import { fetchBlobUrl } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import { useApiError } from '../../shared/hooks/useApiError';
import { SignaturePad, type SignatureValue } from '../documents/SignaturePad';
import './SignatureCard.css';

/**
 * The signature this account signs with. It is drawn or uploaded once here and belongs to the
 * holder alone; every approval they give carries it, stamped with their name and Flow ID.
 */
export function SignatureCard() {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<SignatureValue | null>(null);
  const current = useQuery({ queryKey: ['my-signature'], queryFn: () => fetchBlobUrl('/me/signature'), staleTime: 60_000 });

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['my-signature'] });
    // The approve dialog on an open paper reads whether a signature is on file.
    await queryClient.invalidateQueries({ queryKey: ['document'] });
  };
  const save = useMutation({
    mutationFn: () => queries.setMySignature(draft!),
    onSuccess: async () => { setDraft(null); toast('success', t('account.signatureSaved')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const remove = useMutation({
    mutationFn: () => queries.removeMySignature(),
    onSuccess: async () => { toast('success', t('account.signatureRemoved')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });

  return (
    <Card>
      <h3 className="card__title">{t('account.signatureTitle')}</h3>
      <p className="signature-card__body">{t('account.signatureBody')}</p>
      <div className="signature-card__current">
        {current.data ? (
          <>
            <img className="signature-card__image" src={current.data} alt={t('account.signatureTitle')} />
            <span className="signature-card__hint">{t('account.signatureOnFile')}</span>
          </>
        ) : (
          <span className="signature-card__hint">{t('account.signatureNone')}</span>
        )}
      </div>
      <SignaturePad value={draft} onChange={setDraft} />
      <div className="signature-card__actions">
        <Button disabled={!draft} loading={save.isPending} onClick={() => save.mutate()}>{t('account.signatureSave')}</Button>
        {current.data && <Button variant="ghost" loading={remove.isPending} onClick={() => remove.mutate()}>{t('account.signatureRemove')}</Button>}
      </div>
    </Card>
  );
}
