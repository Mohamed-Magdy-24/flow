import { useTranslation } from 'react-i18next';
import { Button } from '../Button/Button';
import { EmptyState } from './EmptyState';

/**
 * A screen that could not load says what happened and offers the one action that can fix it. A dead
 * end with no retry leaves a person reloading the page and guessing whether the product is broken.
 */
export function QueryError({ onRetry, detail }: { onRetry?: () => void; detail?: string }) {
  const { t } = useTranslation();
  return (
    <EmptyState
      tone="error"
      title={t('errors.unknown')}
      body={detail ?? t('errors.loadFailed')}
      action={onRetry ? <Button variant="secondary" onClick={onRetry}>{t('common.retry')}</Button> : undefined}
    />
  );
}
