import { useQuery } from '@tanstack/react-query';
import { queries } from '../../../shared/api/queries';
import type { MySignature } from '../../../shared/api/types';
import '.././SignatureCard.css';

export function SignatureThumbnail({ signature }: { signature: MySignature }) {
  const image = useQuery({
    queryKey: ['my-signature-image', signature.id],
    queryFn: () => queries.mySignatureImageBlob(signature.id),
    staleTime: 60_000,
  });
  if (!image.data) return <span className="signature-card__thumb signature-card__thumb--empty" aria-hidden="true" />;
  return <img className="signature-card__thumb" src={image.data} alt={signature.label} />;
}
