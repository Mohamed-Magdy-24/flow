

import { useQuery } from '@tanstack/react-query';

import { useAuth } from '../../../shared/auth/AuthContext';
import { useTranslation } from 'react-i18next';

import { fetchBlobUrl } from '../../../shared/api/client';

export function SavedSignature() {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const image = useQuery({ queryKey: ['my-signature'], queryFn: () => fetchBlobUrl('/me/signature'), staleTime: 60_000 });
  return (
    <figure className="detail-signature__mark">
      {image.data ? <img className="detail-signature" src={image.data} alt={t('actions.signature')} /> : null}
      <figcaption className="detail-signature__who">{t('actions.signatureOnFile', { name: profile?.fullName ?? '', id: profile?.publicId ?? '' })}</figcaption>
    </figure>
  );
}
