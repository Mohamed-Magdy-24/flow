import { useMemo } from 'react';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BookOpen, RotateCcw, Sparkles } from 'lucide-react';
import { Card, EmptyState, Input } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { useAuth } from '../../shared/auth/AuthContext';
import { visibleGuideEntries } from '../onboarding/guide-catalog';
import { readPendingGrant } from '../onboarding/role-grant';
import './GuidePage.css';

/**
 * Settings → Guide: every feature this person's role may use, A to Z in their
 * language, each explained in plain words with a button to the exact screen.
 * The list is filtered by the same effective capabilities the routes check,
 * so it grows by itself when a role is granted — and a pending grant is
 * announced at the top with its step-by-step tutorial.
 */
export function GuidePage() {
  const { t, i18n } = useTranslation();
  const { profile, can } = useAuth();
  const { state, setter } = useViewModelState({ term: '' });
  const { term } = state; const setTerm = setter('term');

  const entries = useMemo(() => {
    const visible = visibleGuideEntries({ can, integrationsUsable: profile?.integrations?.usable ?? 0 });
    const titled = visible.map((e) => ({
      ...e,
      title: t(`guide.entry.${e.id}.title`),
      body: t(`guide.entry.${e.id}.body`),
      action: t(`guide.entry.${e.id}.action`),
    }));
    titled.sort((a, b) => a.title.localeCompare(b.title, i18n.language));
    const q = term.trim().toLowerCase();
    return q ? titled.filter((e) => `${e.title} ${e.body}`.toLowerCase().includes(q)) : titled;
  }, [can, profile?.integrations?.usable, t, i18n.language, term]);

  const pending =
    (profile ? readPendingGrant(profile.id) : null) ??
    ((profile as { pendingGuideRoles?: string[] } | null)?.pendingGuideRoles?.length
      ? { roles: (profile as { pendingGuideRoles?: string[] }).pendingGuideRoles }
      : null);

  return (
    <>
      <PageHeader
        title={t('guide.title')}
        subtitle={t('guide.subtitle')}
        actions={
          <Link className="btn btn--secondary" to="/?onboarding=replay">
            <RotateCcw size={16} aria-hidden="true" /> {t('guide.replay')}
          </Link>
        }
      />
      {pending && (
        <Card className="guide__new">
          <span className="guide__new-icon" aria-hidden="true"><Sparkles size={18} /></span>
          <span className="guide__new-text">
            <strong>{t('guide.newForYou')}</strong>
            <span>{t('guide.newForYouHint')}</span>
          </span>
          <Link className="btn btn--primary" to="/?roleTutorial=1">{t('guide.startTutorial')}</Link>
        </Card>
      )}
      <div className="guide__tools">
        <Input
          label={t('guide.search')}
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          maxLength={100}
        />
        <span className="guide__count">{t('guide.count', { count: entries.length })}</span>
      </div>
      {entries.length === 0 ? (
        <EmptyState title={t('guide.empty')} />
      ) : (
        <div className="guide__grid">
          {entries.map((e) => (
            <Card key={e.id} className="guide__card">
              <span className="guide__icon" aria-hidden="true"><BookOpen size={18} /></span>
              <h2 className="guide__name">{e.title}</h2>
              <p className="guide__body">{e.body}</p>
              <Link className="btn btn--secondary guide__action" to={e.route}>
                {e.action} <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </Card>
          ))}
        </div>
      )}
      <p className="guide__replay-hint">{t('guide.replayHint')}</p>
    </>
  );
}
