import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Avatar, Disclosure } from '../../design-system/components';
import type { DecisionTimePerson, DecisionTimePaper } from '../../shared/api/types';

/**
 * One person's card: his photo, his name, the meter of how long he takes, and the papers he decided with
 * the hours he held each one. The meter is drawn against the slowest person on the page, so the bar means
 * "compared with the others here", never a made-up scale.
 */
export function DecisionTimeCard({ person, share, slowestLabel }: {
  person: DecisionTimePerson;
  share: number;
  slowestLabel: boolean;
}) {
  const { t, i18n } = useTranslation();
  const hours = (value: number) => value < 1 ? t('dashboard.lessThanHour') : t('dashboard.hoursValue', { hours: new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(value) });
  const moment = (iso: string) => new Intl.DateTimeFormat(i18n.language, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso));
  return (
    <article className="decision-card">
      <header className="decision-card__head">
        <Avatar name={person.name} userId={person.userId} hasPhoto={person.hasPhoto} size={36} />
        <div className="decision-card__who">
          <strong className="decision-card__name">{person.name}</strong>
          <span className="decision-card__role">{t(`roles.${person.roleCode}`, { defaultValue: person.roleCode })}</span>
        </div>
        <span className="decision-card__avg">{hours(person.avgHours)}</span>
      </header>
      <div className="decision-card__meter" role="img" aria-label={hours(person.avgHours)}>
        <span className="decision-card__fill" style={{ inlineSize: `${share}%` }} data-slowest={slowestLabel} />
      </div>
      <p className="decision-card__facts">
        {t('dashboard.decisionTime.facts', {
          count: new Intl.NumberFormat(i18n.language).format(person.decidedCount),
          hours: person.totalHours < 1 ? t('dashboard.lessThanHour')
            : t('dashboard.hoursValue', { hours: new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(person.totalHours) }),
        })}
      </p>
      {person.papers.length === 0 ? <p className="decision-card__facts">{t('dashboard.decisionTime.noPapers')}</p> : (
        <Disclosure titleKey="dashboard.decisionTime.papers">
          <ul className="decision-papers">
            {person.papers.map((paper) => <DecisionPaperRow key={`${paper.documentId}-${paper.stepNo}`} paper={paper} moment={moment} hours={hours} />)}
          </ul>
        </Disclosure>
      )}
    </article>
  );
}

function DecisionPaperRow({ paper, moment, hours }: {
  paper: DecisionTimePaper;
  moment: (iso: string) => string;
  hours: (value: number) => string;
}) {
  const { t, i18n } = useTranslation();
  const typeName = (i18n.language === 'ar' ? paper.typeNameAr : paper.typeNameEn) || paper.typeCode;
  return (
    <li className="decision-paper">
      <Link to={`/documents/${paper.documentId}`}>{paper.number ?? paper.typeCode}</Link>
      <span className="decision-paper__type">{typeName}</span>
      <span className="decision-paper__when">{moment(paper.from)} → {moment(paper.to)}</span>
      <span className="decision-paper__hours">{hours(paper.hours)}</span>
      <span className="decision-paper__now">{t('dashboard.decisionTime.nowHeldBy')}: {paper.currentHolder || '—'}</span>
    </li>
  );
}
