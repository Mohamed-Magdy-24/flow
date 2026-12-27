import { iso } from '../../../shared/bidi';

import { useQuery } from '@tanstack/react-query';

import { useTranslation } from 'react-i18next';

import { fetchBlobUrl } from '../../../shared/api/client';

export function SignatureMark({ documentId, stepNo, revision, who }: { documentId: string; stepNo: number; revision: number; who: string }) {
  const { t } = useTranslation();
  const image = useQuery({
    queryKey: ['signature', documentId, stepNo, revision],
    queryFn: () => fetchBlobUrl(`/documents/${documentId}/signatures/${stepNo}?revision=${revision}`),
    staleTime: 5 * 60_000,
  });
  // The mark carries whose signature it is: name, Flow ID and position, printed under the picture.
  if (!image.data) return null;
  return (
    <figure className="detail-signature__mark">
      <img className="detail-signature" src={image.data} alt={who || t('detail.signature')} />
      {who ? <figcaption className="detail-signature__who">{iso(who)}</figcaption> : null}
    </figure>
  );
}
