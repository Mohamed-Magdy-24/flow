import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '../../design-system/components';
import { useAuth } from '../../shared/auth/AuthContext';
import { HomePage } from './HomePage';

/**
 * The first screen an account lands on.
 *
 * His 5.1 and 5.2: the administrator's landing must not tell him his account has no permissions and
 * leave him there. On a fresh installation there is no location yet, and the person who registered
 * with the setup code is the one who creates it — so he is walked through setup instead: one card,
 * one sentence, one button to the screen that starts it. Everybody else without a location still
 * gets the explanation of how access is granted, which is the truth for them.
 */
export function Landing() {
  const { t } = useTranslation();
  const { profile, can } = useAuth();
  const navigate = useNavigate();
  if (profile && profile.sites.length === 0) {
    if (can('manageSites') || can('manageUserRoles') || can('manageDocuments'))
      return (
        <EmptyState
          title={t('home.setupTitle')}
          body={t('home.setupText')}
          action={<button className="btn btn--primary" onClick={() => navigate('/settings/locations')}>{t('home.setupAction')}</button>}
        />
      );
    if (!can('allSites'))
      return (
        <EmptyState
          title={t('account.pendingTitle')}
          body={t('account.pendingText', { id: profile.publicId })}
          action={<button className="btn btn--secondary" onClick={() => navigate('/settings/account')}>{t('account.openSettings')}</button>}
        />
      );
  }
  return <HomePage />;
}
