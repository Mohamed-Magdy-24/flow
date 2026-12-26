import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, QueryError, SkeletonRows, useToast } from '../../../design-system/components';
import { fetchBlobUrl } from '../../../shared/api/client';
import { queries } from '../../../shared/api/queries';
import type { MySignature } from '../../../shared/api/types';
import { useApiError } from '../../../shared/hooks/useApiError';
import { DEFAULT_SIGNATURE_MAX_BYTES, SignaturePad, type SignatureValue } from '../../documents/SignaturePad';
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
