import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Avatar, Badge, Button, Card, Dialog, EmptyState, QueryError, SkeletonRows, Table, type Column, useToast } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { queries } from '../../shared/api/queries';
import type { PaperGrant, PaperPermissionPerson } from '../../shared/api/types';
import { useApiError } from '../../shared/hooks/useApiError';
import './PaperPermissionsPage.css';

const keyOf = (permission: string, siteId: string, counterpartSiteId: string | null) => `${permission}|${siteId}|${counterpartSiteId ?? ''}`;

/**
 * Who may do what with a paper, one person at a time and factory by factory: create a paper
 * there, receive the paper original there, print it there, and send it from one factory to a
 * named other one. Every right is a row the finance manager or a top approver sets here; nothing
 * about it is baked into a role.
 */
export function PaperPermissionsPage() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const overview = useQuery({ queryKey: ['paper-permissions'], queryFn: queries.paperPermissions });
  const [editing, setEditing] = useState<PaperPermissionPerson | null>(null);
  const [grants, setGrants] = useState<PaperGrant[]>([]);
  const ar = i18n.language === 'ar';

  const open = (u: PaperPermissionPerson) => {
    setEditing(u);
    setGrants(u.grants.map((g) => ({ permission: g.permission, siteId: g.siteId, counterpartSiteId: g.counterpartSiteId })));
  };
  const has = (permission: string, siteId: string, counterpartSiteId: string | null = null) =>
    grants.some((g) => keyOf(g.permission, g.siteId, g.counterpartSiteId) === keyOf(permission, siteId, counterpartSiteId));
  const toggle = (permission: string, siteId: string, counterpartSiteId: string | null = null) =>
    setGrants((current) =>
      has(permission, siteId, counterpartSiteId)
        ? current.filter((g) => keyOf(g.permission, g.siteId, g.counterpartSiteId) !== keyOf(permission, siteId, counterpartSiteId))
        : [...current, { permission, siteId, counterpartSiteId }],
    );

  const save = useMutation({
    mutationFn: () => queries.setPaperPermissions(editing!.id, grants),
    onSuccess: async () => {
      setEditing(null);
      toast('success', t('paper.saved'));
      await queryClient.invalidateQueries({ queryKey: ['paper-permissions'] });
    },
    onError: (e) => toast('error', apiError(e)),
  });

  if (overview.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (overview.isError) return <QueryError onRetry={() => { void overview.refetch(); }} />;

  const data = overview.data!;
  const siteCode = (id: string) => data.sites.find((s) => s.id === id)?.code ?? '?';
  const siteName = (id: string) => {
    const s = data.sites.find((x) => x.id === id);
    return s ? (ar ? s.nameAr : s.nameEn) : '';
  };
  const kindLabel = (code: string) => t(`paper.kind.${code}`, { defaultValue: code });
  // A send right names the factory it goes to; without it the summary would read as if the paper could go anywhere.
  const summary = (u: PaperPermissionPerson) =>
    u.grants.length === 0
      ? t('paper.none')
      : [...new Set(u.grants.map((g) => siteCode(g.siteId)))]
          .map((code) => `${code}: ${u.grants.filter((g) => siteCode(g.siteId) === code).map((g) => (g.counterpartSiteCode ? `${kindLabel(g.permission)}→${g.counterpartSiteCode}` : kindLabel(g.permission))).join(', ')}`)
          .join(' · ');

  const siteKinds = data.kinds.filter((k) => k.direction === 'site');
  const routeKinds = data.kinds.filter((k) => k.direction === 'route');
  const factories = editing ? data.sites.filter((s) => editing.siteIds.includes(s.id)) : [];
  const others = (siteId: string) => factories.filter((s) => s.id !== siteId);

  const columns: Column<PaperPermissionPerson>[] = [
    {
      key: 'user', header: t('paper.person'),
      render: (u) => (
        <span className="paper-perms__person">
          <Avatar name={u.fullName} userId={u.id} hasPhoto={false} />
          <span>
            <div>{u.fullName}</div>
            <div className="paper-perms__id">{u.publicId}</div>
          </span>
        </span>
      ),
    },
    {
      key: 'factories', header: t('paper.factories'),
      render: (u) => (u.siteIds.length ? <span className="paper-perms__badges">{u.siteIds.map((id) => <Badge key={id} tone="neutral">{siteCode(id)}</Badge>)}</span> : '—'),
    },
    { key: 'rights', header: t('paper.rights'), render: (u) => <span className="paper-perms__rights">{summary(u)}</span> },
    { key: 'act', header: '', render: (u) => <Button size="sm" variant="secondary" onClick={() => open(u)}>{t('paper.edit')}</Button> },
  ];

  return (
    <>
      <PageHeader title={t('paper.title')} subtitle={t('paper.subtitle')} />
      <Card>
        {data.users.length ? <Table columns={columns} rows={data.users} rowKey={(u) => u.id} /> : <EmptyState title={t('paper.noUsers')} />}
      </Card>
      {editing && (
        <Dialog
          title={t('paper.editFor', { name: editing.fullName })}
          onClose={() => setEditing(null)}
          actions={
            <>
              <Button variant="ghost" onClick={() => setEditing(null)}>{t('common.cancel')}</Button>
              <Button loading={save.isPending} onClick={() => save.mutate()}>{t('common.save')}</Button>
            </>
          }
        >
          <div className="paper-perms__dialog">
            <p className="paper-perms__hint">{t('paper.hint')}</p>
            {factories.length === 0 ? (
              <p className="paper-perms__hint">{t('paper.noFactory')}</p>
            ) : (
              factories.map((s) => (
                <section key={s.id} className="paper-perms__group">
                  <h4 className="paper-perms__groupTitle">{s.code} · {siteName(s.id)}</h4>
                  <div className="paper-perms__checks">
                    {siteKinds.map((k) => (
                      <label key={k.code} className="paper-perms__check">
                        <input type="checkbox" checked={has(k.code, s.id)} onChange={() => toggle(k.code, s.id)} />
                        {kindLabel(k.code)}
                      </label>
                    ))}
                  </div>
                  {others(s.id).length > 0 && routeKinds.map((k) => (
                    <div key={k.code} className="paper-perms__route">
                      <span className="paper-perms__routeLabel">{t('paper.sendFrom', { code: s.code })}</span>
                      <div className="paper-perms__checks">
                        {others(s.id).map((to) => (
                          <label key={to.id} className="paper-perms__check">
                            <input type="checkbox" checked={has(k.code, s.id, to.id)} onChange={() => toggle(k.code, s.id, to.id)} />
                            {to.code}
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </section>
              ))
            )}
          </div>
        </Dialog>
      )}
    </>
  );
}
