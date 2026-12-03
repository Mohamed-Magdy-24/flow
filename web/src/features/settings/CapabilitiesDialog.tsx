import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Dialog, Select, SkeletonRows, useToast } from '../../design-system/components';
import { api } from '../../shared/api/client';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';

type Effect = 'default' | 'allow' | 'deny';

/** Per-user allow/deny on top of the position roles. Only capabilities the server enforces today are listed. */
export function CapabilitiesDialog({ user, onClose }: { user: { id: string; fullName: string; roleCodes: string[] }; onClose: () => void }) {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const caps = (profile?.catalog?.capabilities ?? []).filter((c) => c.enforced);
  const current = useQuery({ queryKey: ['capabilities', user.id], queryFn: () => api<{ overrides: { key: string; effect: 'allow' | 'deny' }[] }>(`/access/users/${user.id}/capabilities`) });
  const [values, setValues] = useState<Record<string, Effect>>({});
  useEffect(() => {
    if (current.data) setValues(Object.fromEntries(current.data.overrides.map((o) => [o.key, o.effect])));
  }, [current.data]);
  const save = useMutation({
    mutationFn: () =>
      api(`/access/users/${user.id}/capabilities`, {
        method: 'PUT',
        body: { overrides: Object.entries(values).filter(([, v]) => v !== 'default').map(([key, effect]) => ({ key, effect })) },
      }),
    onSuccess: async () => { toast('success', t('settings.saved')); await queryClient.invalidateQueries({ queryKey: ['capabilities', user.id] }); onClose(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const byArea = caps.reduce<Record<string, typeof caps>>((acc, c) => ({ ...acc, [c.area]: [...(acc[c.area] ?? []), c] }), {});
  const heldByRole = (c: (typeof caps)[number]) => c.everyone === true || c.roles.some((r) => user.roleCodes.includes(r));

  return (
    <Dialog
      title={t('capabilities.title', { name: user.fullName })}
      onClose={onClose}
      actions={
        <>
          <Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
          <Button loading={save.isPending} onClick={() => save.mutate()}>{t('common.save')}</Button>
        </>
      }
    >
      {current.isLoading ? (
        <SkeletonRows label={t('common.loading')} />
      ) : (
        <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
          <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>{t('capabilities.note')}</p>
          {Object.entries(byArea).map(([area, items]) => (
            <div key={area} style={{ display: 'grid', gap: 'var(--space-2)' }}>
              <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>{t(`capabilities.area.${area}`)}</div>
              {items.map((c) => (
                <Select
                  key={c.key}
                  label={t(`capabilities.name.${c.key}`, { defaultValue: c.key })}
                  value={values[c.key] ?? 'default'}
                  onChange={(e) => setValues({ ...values, [c.key]: e.target.value as Effect })}
                >
                  <option value="default">{t('capabilities.default', { state: heldByRole(c) ? t('capabilities.has') : t('capabilities.hasNot') })}</option>
                  <option value="allow">{t('capabilities.allow')}</option>
                  <option value="deny">{t('capabilities.deny')}</option>
                </Select>
              ))}
            </div>
          ))}
        </div>
      )}
    </Dialog>
  );
}
