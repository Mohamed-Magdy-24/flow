import { useTranslation } from 'react-i18next';
import { useAuth } from '../shared/auth/AuthContext';

/**
 * Which factory a list is showing, in words. The header selector is the switch; this is the answer to
 * "which factory am I looking at", readable without opening anything - including when the answer is
 * that the list spans every factory.
 */
export function FactoryScope() {
  const { t, i18n } = useTranslation();
  const { activeSite, profile } = useAuth();
  const site = profile?.sites.find((s) => s.id === activeSite) ?? null;
  if (site) {
    const name = (i18n.language === 'ar' ? site.nameAr : site.nameEn) || site.code;
    return (
      <p className="factory-scope">
        {t('scope.showingFactory', { location: name })} · <bdi>{site.code}</bdi>
      </p>
    );
  }
  return <p className="factory-scope">{t('scope.showingAll')}</p>;
}
