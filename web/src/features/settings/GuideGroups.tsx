import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, BookOpen } from 'lucide-react';
import { Card } from '../../design-system/components';

/** One card per feature: the plain-words explanation and the button to the exact screen. */
export interface GuideCardEntry {
  id: string;
  title: string;
  body: string;
  action: string;
  route: string;
}

const Grid = ({ entries }: { entries: readonly GuideCardEntry[] }) => (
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
);

/**
 * The Guide in two parts: the steps an administrator takes to bring the installation up, in the
 * order he takes them, then everything else A to Z. The paper type leads, because nothing else in a
 * paper-based installation means anything until there is a paper to raise (his line 322).
 */
export function GuideGroups({ setup, rest }: { setup: readonly GuideCardEntry[]; rest: readonly GuideCardEntry[] }) {
  const { t } = useTranslation();
  return (
    <>
      {setup.length > 0 && (
        <section className="guide__group" aria-labelledby="guide-setup">
          <h2 className="guide__group-title" id="guide-setup">{t('guide.setupFirst')}</h2>
          <p className="guide__group-hint">{t('guide.setupHint')}</p>
          <Grid entries={setup} />
        </section>
      )}
      {rest.length > 0 && (
        <section className="guide__group" aria-labelledby="guide-rest">
          <h2 className="guide__group-title" id="guide-rest">{t('guide.allFeatures')}</h2>
          <Grid entries={rest} />
        </section>
      )}
    </>
  );
}
