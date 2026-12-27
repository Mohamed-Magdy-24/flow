import { useQuery } from '@tanstack/react-query';
import { fetchBlobUrl } from '../../../shared/api/client';
import type { MySignature } from '../../../shared/api/types';
import '.././SignatureCard.css';

export function SignatureThumbnail({ signature }: { signature: MySignature }) {
  const image = useQuery({
    queryKey: ['my-signature-image', signature.id],
    queryFn: () => fetchBlobUrl(`/me/signatures/${encodeURIComponent(signature.id)}/image`),
    staleTime: 60_000,
  });
  if (!image.data) return <span className="signature-card__thumb signature-card__thumb--empty" aria-hidden="true" />;
  return <img className="signature-card__thumb" src={image.data} alt={signature.label} />;
}
