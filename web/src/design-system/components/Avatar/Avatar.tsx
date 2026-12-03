import { useQuery } from '@tanstack/react-query';
import { fetchBlobUrl } from '../../../shared/api/client';
import './Avatar.css';

const initials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');

/** Initials by default; the uploaded photo when the user has one (`userId` plus `hasPhoto`). */
export function Avatar({ name, userId, hasPhoto, size }: { name: string; userId?: string; hasPhoto?: boolean; size?: number }) {
  const photo = useQuery({
    queryKey: ['avatar', userId],
    queryFn: () => fetchBlobUrl(`/users/${userId}/avatar`),
    enabled: Boolean(userId && hasPhoto),
    staleTime: 5 * 60_000,
  });
  const style = size ? { width: `${size}px`, height: `${size}px`, fontSize: `${Math.max(11, size / 3)}px` } : undefined;
  return (
    <span className="avatar" aria-hidden="true" style={style}>
      {photo.data ? <img className="avatar__img" src={photo.data} alt="" /> : initials(name)}
    </span>
  );
}
