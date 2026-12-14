import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Card, useToast } from '../../design-system/components';
import { api } from '../../shared/api/client';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import './ThemePicker.css';

type Appearance = 'light' | 'dark' | 'reference';
type Accent = 'steel' | 'cobalt' | 'clay';

const APPEARANCES: Appearance[] = ['light', 'dark', 'reference'];
const ACCENTS: Accent[] = ['steel', 'cobalt', 'clay'];

/**
 * The look this account uses, kept with the account so it follows the person to any device. Two
 * choices, not one: the appearance decides the surfaces and the text, the accent decides the single
 * colour that marks what is live. A cream palette keeps its own ink and brick, so the accent control
 * says so instead of pretending to change it.
 */
export function ThemePicker() {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: (body: { theme?: Appearance; accent?: Accent }) => api('/me', { method: 'PATCH', body }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      toast('success', t('theme.saved'));
    },
    onError: (e) => toast('error', apiError(e)),
  });
  const theme: Appearance = profile?.theme ?? 'light';
  const accent: Accent = profile?.accent ?? 'steel';
  const accentLocked = theme === 'reference';

  return (
    <Card title={t('theme.title')}>
      <p className="theme__hint">{t('theme.hint')}</p>
      <div className="theme__section">
        <span className="eyebrow">{t('theme.appearance')}</span>
        <div className="theme__grid" role="radiogroup" aria-label={t('theme.appearance')}>
          {APPEARANCES.map((name) => (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={theme === name}
              className={`theme__option${theme === name ? ' theme__option--active' : ''}`}
              disabled={save.isPending}
              onClick={() => save.mutate({ theme: name })}
            >
              <span className={`theme__swatch theme__swatch--${name}`} aria-hidden="true">
                <span className="theme__swatch-bar" />
                <span className="theme__swatch-dot" />
              </span>
              <span className="theme__name">{t(`theme.name.${name}`)}</span>
              <span className="theme__note">{t(`theme.note.${name}`)}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="theme__section">
        <span className="eyebrow">{t('theme.accent')}</span>
        <div className="theme__accents" role="radiogroup" aria-label={t('theme.accent')}>
          {ACCENTS.map((name) => (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={accent === name && !accentLocked}
              aria-disabled={accentLocked || undefined}
              className={`theme__accent${accent === name && !accentLocked ? ' theme__accent--active' : ''}`}
              disabled={save.isPending || accentLocked}
              onClick={() => save.mutate({ accent: name })}
            >
              <span className={`theme__accentdot theme__accentdot--${name}`} aria-hidden="true" />
              {t(`theme.accentName.${name}`)}
            </button>
          ))}
        </div>
        <p className="theme__accenthint">{accentLocked ? t('theme.note.reference') : t('theme.accentHint')}</p>
      </div>
    </Card>
  );
}
