import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { EmptyState } from './design-system/components';
import { useAuth } from './shared/auth/AuthContext';

export type AuthState = ReturnType<typeof useAuth>;

/**
 * Pages hidden from a role in the sidebar are also closed by address: a person who types the URL of a
 * screen his capabilities do not open gets the refusal, not the screen. His words are that a user must
 * never see a feature he has no permission for, so this is the address half of that promise, and the
 * same capabilities the sidebar and the server use decide it.
 */
export function Guard({ allowed, children }: { allowed: (auth: AuthState) => boolean; children: ReactNode }) {
  const { t } = useTranslation();
  const auth = useAuth();
  if (!auth.profile) return null;
  if (!allowed(auth))
    return (
      <EmptyState
        title={t('common.noAccessPage')}
        action={<Link className="btn btn--secondary" to="/">{t('common.backHome')}</Link>}
      />
    );
  return <>{children}</>;
}
