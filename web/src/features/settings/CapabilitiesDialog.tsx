import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Dialog, Select, SkeletonRows, useToast } from '../../design-system/components';
import { api } from '../../shared/api/client';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import type { Site } from '../../shared/api/types';

type Effect = 'default' | 'allow' | 'deny';
type OverrideRow = { key: string; effect: 'allow' | 'deny'; siteId: string | null };

/** Scope key for the values map: '' is the global override, otherwise a site id. */
const GLOBAL = '';

/**
 * Per-user allow/deny on top of the position roles, global or limited to one factory.
 * Only capabilities the server enforces today are listed.
 */
export function CapabilitiesDialog({ user, sites, onClose }: { user: { id: string; fullName: string; roleCodes: string[] }; sites: Site[]; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const { profile } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const caps = (profile?.catalog?.capabilities ?? []).filter((c) => c.enforced);
  const current = useQuery({ queryKey: ['capabilities', user.id], queryFn: () => api<{ overrides: OverrideRow[] }>(`/access/users/${user.id}/capabilities`) });
  const [scope, setScope] = useState<string>(GLOBAL);
  const [values, setValues] = useState<Record<string, Record<string, Effect>>>({});
  useEffect(() => {
    if (!current.data) return;
    const next: Record<string, Record<string, Effect>> = {};
    for (const o of current.data.overrides) {
      const s = o.siteId ?? GLOBAL;
      next[s] = { ...next[s], [o.key]: o.effect };
    }
    setValues(next);
  }, [current.data]);
  const save = useMutation({
    mutationFn: () =>
      api(`/access/users/${user.id}/capabilities`, {
        method: 'PUT',
        body: {
          overrides: Object.entries(values).flatMap(([s, perScope]) =>
            Object.entries(perScope)
              .filter(([, v]) => v !== 'default')
              .map(([key, effect]) => ({ key, effect, ...(s === GLOBAL ? {} : { siteId: s }) })),
          ),
        },
      }),
    onSuccess: async () => { toast('success', t('settings.saved')); await queryClient.invalidateQueries({ queryKey: ['capabilities', user.id] }); onClose(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const byArea = caps.reduce<Record<string, typeof caps>>((acc, c) => ({ ...acc, [c.area]: [...(acc[c.area] ?? []), c] }), {});
  const heldByRole = (c: (typeof caps)[number]) => c.everyone === true || c.roles.some((r) => user.roleCodes.includes(r));
  /** What "Default" resolves to in the selected scope: a scoped row falls back to the global override, then the roles. */
  const defaultState = (c: (typeof caps)[number]): boolean => {
    if (scope === GLOBAL) return heldByRole(c);
    const globalEffect = values[GLOBAL]?.[c.key];
    if (globalEffect === 'allow') return true;
    if (globalEffect === 'deny') return false;
    return heldByRole(c);
  };
  const siteName = (s: Site) => `${s.code} · ${i18n.language === 'ar' ? s.nameAr : s.nameEn}`;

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
          <Select label={t('capabilities.scope')} value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value={GLOBAL}>{t('topbar.allFactories')}</option>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>{siteName(s)}</option>
            ))}
          </Select>
          {Object.entries(byArea).map(([area, items]) => (
            <div key={area} style={{ display: 'grid', gap: 'var(--space-2)' }}>
              <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>{t(`capabilities.area.${area}`)}</div>
              {items.map((c) => (
                <Select
                  key={c.key}
                  label={t(`capabilities.name.${c.key}`, { defaultValue: c.key })}
                  value={values[scope]?.[c.key] ?? 'default'}
                  onChange={(e) => setValues({ ...values, [scope]: { ...values[scope], [c.key]: e.target.value as Effect } })}
                >
                  <option value="default">{t('capabilities.default', { state: defaultState(c) ? t('capabilities.has') : t('capabilities.hasNot') })}</option>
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
