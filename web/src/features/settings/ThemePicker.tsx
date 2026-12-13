import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Card, useToast } from '../../design-system/components';
import { api } from '../../shared/api/client';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import './ThemePicker.css';

const THEMES = ['light', 'reference'] as const;

/** The look this account uses, kept with the account so it follows the person to any device. */
export function ThemePicker() {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: (theme: (typeof THEMES)[number]) => api('/me', { method: 'PATCH', body: { theme } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      toast('success', t('theme.saved'));
    },
    onError: (e) => toast('error', apiError(e)),
  });
  const current = profile?.theme ?? 'light';

  return (
    <Card title={t('theme.title')}>
      <p className="theme__hint">{t('theme.hint')}</p>
      <div className="theme__grid" role="radiogroup" aria-label={t('theme.title')}>
        {THEMES.map((name) => (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={current === name}
            className={`theme__option${current === name ? ' theme__option--active' : ''}`}
            disabled={save.isPending}
            onClick={() => save.mutate(name)}
          >
            <span className={`theme__swatch theme__swatch--${name}`} aria-hidden="true" />
            <span className="theme__name">{t(`theme.name.${name}`)}</span>
            <span className="theme__note">{t(`theme.note.${name}`)}</span>
          </button>
        ))}
      </div>
    </Card>
  );
}
