import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Select } from '../../design-system/components';
import { api } from '../../shared/api/client';
import { useAuth } from '../../shared/auth/AuthContext';

/** A colleague picker backed by the staff directory (needs users.viewDirectory; the list is empty without it). */
export function PersonSelect({
  label,
  value,
  onChange,
  includeSelf = false,
  emptyLabel,
}: {
  label: string;
  value: string;
  onChange: (id: string) => void;
  /** Filters may name the reader themselves; handing work over may not. */
  includeSelf?: boolean;
  emptyLabel?: string;
}) {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const dir = useQuery({ queryKey: ['directory'], queryFn: () => api<{ items: { id: string; fullName: string }[] }>('/directory') });
  const items = (dir.data?.items ?? []).filter((u) => includeSelf || u.id !== profile?.id);
  return (
    <Select label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{emptyLabel ?? t('granular.choose')}</option>
      {items.map((u) => (
        <option key={u.id} value={u.id}>{u.fullName}</option>
      ))}
    </Select>
  );
}
