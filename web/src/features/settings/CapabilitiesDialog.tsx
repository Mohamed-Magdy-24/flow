import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { Button, Dialog, Select, SkeletonRows, useToast } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError, useFieldErrors } from '../../shared/hooks/useApiError';
import { capabilityRefusalRows, type SentOverride } from './capabilityRefusalRows';
import type { Site } from '../../shared/api/types';
import { usePendingOutcomeNotice } from './usePendingChanges';

type Effect = 'default' | 'allow' | 'deny';
type Expiry = 'none' | 'day' | 'week' | 'month';
const EXPIRY_MS: { [K in Expiry]: number } = { none: 0, day: 86_400_000, week: 7 * 86_400_000, month: 30 * 86_400_000 };
/** Original override per `key|siteId|departmentId`, so unchanged rows keep their expiry. */
type CapabilityOrigins = { [overrideId: string]: { effect: string; expiresAt: string } };
/** Chosen effect per scope ('' = global, else site id), then per capability key. */
type CapabilityValuesByScope = { [scope: string]: { [capabilityKey: string]: Effect } };
interface CapabilitiesView {
  scope: string; depts: Set<string>; expiry: Expiry;
  orig: CapabilityOrigins; values: CapabilityValuesByScope;
  /** The overrides this save sent, so a refusal that names one by its place can be read back. */
  sent: SentOverride[];
  /** The sentences for the parts of the save the server refused, one line each. */
  saveError: string[];
}
const SPECIFIC = 'departments.viewSpecific';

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
  const fieldErrors = useFieldErrors();
  const queryClient = useQueryClient();
  const noticePending = usePendingOutcomeNotice();
  const caps = (profile?.catalog?.capabilities ?? []).filter((c) => c.enforced);
  const current = useQuery({ queryKey: ['capabilities', user.id], queryFn: () => queries.userCapabilities(user.id) });
  const departments = useQuery({ queryKey: ['departments'], queryFn: queries.departments });
  const { state, patch, setter } = useViewModelState<CapabilitiesView>(() => ({
    scope: GLOBAL, depts: new Set(), expiry: 'none', orig: {}, values: {}, sent: [], saveError: [],
  }));
  const { scope, depts, expiry, orig, values, sent, saveError } = state;
  const setSent = setter('sent'); const setSaveError = setter('saveError');
  const setScope = setter('scope'); const setDepts = setter('depts'); const setExpiry = setter('expiry');
  const setValues = setter('values');
  useEffect(() => {
    if (!current.data) return;
    const next: CapabilityValuesByScope = {};
    const d = new Set<string>();
    const o2: CapabilityOrigins = {};
    for (const o of current.data.overrides) {
      o2[`${o.key}|${o.siteId ?? ''}|${o.departmentId ?? ''}`] = { effect: o.effect, expiresAt: o.expiresAt ?? '' };
      if (o.departmentId) { d.add(o.departmentId); continue; }
      const s = o.siteId ?? GLOBAL;
      next[s] = { ...next[s], [o.key]: o.effect };
    }
    patch({ values: next, depts: d, orig: o2 });
  }, [current.data, patch]);
  /** An unchanged row keeps its expiry; a new or changed row gets the chosen one. */
  const expiryFor = (id: string, effect: string): { expiresAt?: string } => {
    const o = orig[id];
    if (o && o.effect === effect) return o.expiresAt ? { expiresAt: o.expiresAt } : {};
    return expiry === 'none' ? {} : { expiresAt: new Date(Date.now() + EXPIRY_MS[expiry]).toISOString() };
  };
  const readOnly = useMutation({
    mutationFn: (on: boolean) => queries.setUserReadOnly(user.id, on),
    onSuccess: async (result) => { if (!(await noticePending(result))) toast('success', t('settings.saved')); await queryClient.invalidateQueries({ queryKey: ['capabilities', user.id] }); onClose(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const overridesToSend = () => [
            ...Object.entries(values).flatMap(([s, perScope]) =>
              Object.entries(perScope)
                .filter(([k, v]) => v !== 'default' && k !== SPECIFIC)
                .map(([key, effect]) => ({ key, effect, ...(s === GLOBAL ? {} : { siteId: s }), ...expiryFor(`${key}|${s}|`, effect) })),
            ),
            ...[...depts].map((departmentId) => ({ key: SPECIFIC, effect: 'allow' as const, departmentId, ...expiryFor(`${SPECIFIC}||${departmentId}`, 'allow') })),
          ];
  const save = useMutation({
    mutationFn: () => {
      // The list is kept so a refusal can name the capability the server meant, not its place.
      const rows = overridesToSend();
      setSent(rows.map((row) => {
        const siteId = 'siteId' in row ? row.siteId : undefined;
        return { key: row.key, ...(siteId ? { siteId } : {}) };
      }));
      setSaveError([]);
      return queries.setUserCapabilities(user.id, rows);
    },
    onSuccess: async (result) => { if (!(await noticePending(result))) toast('success', t('settings.saved')); await queryClient.invalidateQueries({ queryKey: ['capabilities', user.id] }); onClose(); },
    onError: (e) => {
      setSaveError(capabilityRefusalRows(fieldErrors(e), sent,
        (key) => t(`capabilities.name.${key}`, { defaultValue: key }),
        (siteId) => {
          const site = sites.find((s) => s.id === siteId);
          if (!site) return siteId ?? t('topbar.allFactories');
          return `${site.code} · ${i18n.language === 'ar' ? site.nameAr : site.nameEn}`;
        }));
      toast('error', apiError(e));
    },
  });
  const byArea = new Map<string, typeof caps>();
  for (const c of caps) byArea.set(c.area, [...(byArea.get(c.area) ?? []), c]);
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
          {saveError.length > 0 && (
            <ul role="alert" style={{ margin: 0, paddingInlineStart: 'var(--space-4)', color: 'var(--color-danger, #b42318)' }}>
              {saveError.map((line) => <li key={line}>{line}</li>)}
            </ul>
          )}
          <Select label={t('capabilities.scope')} required value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value={GLOBAL}>{t('topbar.allFactories')}</option>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>{siteName(s)}</option>
            ))}
          </Select>
          <Select label={t('capabilities.expiry')} optional value={expiry} onChange={(e) => setExpiry(e.target.value as Expiry)}>
            <option value="none">{t('capabilities.expiryNone')}</option>
            <option value="day">{t('capabilities.expiryDay')}</option>
            <option value="week">{t('capabilities.expiryWeek')}</option>
            <option value="month">{t('capabilities.expiryMonth')}</option>
          </Select>
          {[...byArea].map(([area, items0]) => {
            const items = items0.filter((c) => c.key !== SPECIFIC);
            return (
            <div key={area} style={{ display: 'grid', gap: 'var(--space-2)' }}>
              <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>{t(`capabilities.area.${area}`)}</div>
              {items.map((c) => (
                <Select
                  key={c.key}
                  label={t(`capabilities.name.${c.key}`, { defaultValue: c.key })}
                  optional
                  value={values[scope]?.[c.key] ?? 'default'}
                  onChange={(e) => setValues({ ...values, [scope]: { ...values[scope], [c.key]: e.target.value as Effect } })}
                >
                  <option value="default">{t('capabilities.default', { state: defaultState(c) ? t('capabilities.has') : t('capabilities.hasNot') })}</option>
                  <option value="allow">{t('capabilities.allow')}</option>
                  <option value="deny">{t('capabilities.deny')}</option>
                </Select>
              ))}
              {area === 'visibility' && (
                <fieldset style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: 'var(--space-3)', display: 'grid', gap: 'var(--space-2)' }}>
                  <legend style={{ fontSize: 'var(--text-sm)' }}>{t('capabilities.departments')}</legend>
                  {(departments.data?.items ?? []).map((d) => (
                    <label key={d.id} style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', fontSize: 'var(--text-sm)' }}>
                      <input
                        type="checkbox"
                        checked={depts.has(d.id)}
                        onChange={(e) => { const n = new Set(depts); if (e.target.checked) n.add(d.id); else n.delete(d.id); setDepts(n); }}
                      />
                      {(i18n.language === 'ar' ? d.nameAr : d.nameEn)}
                    </label>
                  ))}
                </fieldset>
              )}
            </div>
            );
          })}
          <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
            <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>{t('capabilities.readOnly')}</div>
            <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>{t('capabilities.readOnlyHint')}</p>
            <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
              <Button variant="ghost" loading={readOnly.isPending} onClick={() => readOnly.mutate(true)}>{t('capabilities.readOnlyOn')}</Button>
              <Button variant="ghost" loading={readOnly.isPending} onClick={() => readOnly.mutate(false)}>{t('capabilities.readOnlyOff')}</Button>
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}
