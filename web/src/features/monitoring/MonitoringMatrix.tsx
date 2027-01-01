import { useTranslation } from 'react-i18next';
import { Avatar, Card } from '../../design-system/components';
import type { PersonMonitoring } from '../../shared/api/types';
import './MonitoringMatrix.css';

/**
 * His words: "a matrix for each card with his photo, name, and ID" and "charts and a matrix per person
 * with photo, name, ID". So each person is a card of his own: who he is, and the four measures broken
 * down by the paper types he raised. A person with nothing raised gets no card - an empty grid tells the
 * reader nothing.
 */
export function MonitoringMatrix({ rows }: { rows: PersonMonitoring[] }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const people = rows.filter((row) => row.byType.length > 0);
  if (people.length === 0) return null;
  return (
    <Card>
      <h3 className="card__title">{t('monitoring.matrixTitle')}</h3>
      <div className="monitoring__matrix">
        {people.map((person) => (
          <article key={person.userId} className="monitoring__matrix-card">
            <header className="monitoring__matrix-head">
              <Avatar name={person.fullName} userId={person.userId} hasPhoto size={32} />
              <div className="monitoring__matrix-who">
                <strong>{person.fullName}</strong>
                <span className="monitoring__matrix-id">
                  {person.publicId}
                  {person.departmentNameEn || person.departmentNameAr
                    ? ` · ${lang === 'ar' ? person.departmentNameAr : person.departmentNameEn}` : ''}
                </span>
              </div>
            </header>
            <table className="monitoring__matrix-table">
              <thead>
                <tr>
                  <th scope="col">{t('monitoring.typeColumn')}</th>
                  {(['raised', 'withdrawn', 'paid', 'purchasing'] as const).map((measure) => (
                    <th key={measure} scope="col">{t(`monitoring.short.${measure}`)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {person.byType.map((type) => (
                  <tr key={type.docTypeId}>
                    <th scope="row">{(lang === 'ar' ? type.nameAr : type.nameEn) || type.code}</th>
                    {(['raised', 'withdrawn', 'paid', 'purchasing'] as const).map((measure) => (
                      <td key={measure} className="monitoring__matrix-cell">
                        {new Intl.NumberFormat(lang).format(type.counts[measure])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </article>
        ))}
      </div>
    </Card>
  );
}
