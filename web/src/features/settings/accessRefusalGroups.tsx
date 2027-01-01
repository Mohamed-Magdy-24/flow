import type { TFunction } from 'i18next';

/**
 * The refused parts of an access request that have no input of their own: a checkbox group is
 * named with its reason, because there is no field to mark. Used by the checker's grant dialog and
 * by the requester's own form, so both answer the same refusal the same way.
 */
const GROUP_LABELS: { [field: string]: string } = {
  roleCodes: 'req.roles', typeCodes: 'req.types', siteIds: 'req.sites', capabilityKeys: 'req.caps',
};

export function RefusedGroups({ refusal, t }: { refusal?: { [field: string]: string } | undefined; t: TFunction }) {
  const rows = Object.entries(refusal ?? {}).filter(([field]) => GROUP_LABELS[field] !== undefined);
  if (rows.length === 0) return null;
  return (
    <ul role="alert" style={{ margin: 0, paddingInlineStart: 'var(--space-4)' }}>
      {rows.map(([field, reason]) => <li key={field}>{t('req.refusedField', { field: t(GROUP_LABELS[field] as string), reason })}</li>)}
    </ul>
  );
}
