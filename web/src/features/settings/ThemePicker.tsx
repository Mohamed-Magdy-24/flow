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
 * A miniature of the product in one appearance: the rail, a plate, a table row carrying a status
 * stamp, a chart line and the button a screen exists for. It wears the appearance by carrying
 * `data-theme` and `data-accent` itself, so every colour in it is the token the real screen would
 * use. Nothing here is a copied palette: change a token and the miniature changes with it.
 */
function AppearancePreview({ appearance, accent }: { appearance: Appearance; accent: Accent }) {
  return (
    <span className="theme__mini" data-theme={appearance} data-accent={accent} aria-hidden="true">
      <span className="theme__mini-rail">
        <span className="theme__mini-logo" />
        <span className="theme__mini-nav" data-on="true" />
        <span className="theme__mini-nav" />
        <span className="theme__mini-nav" />
      </span>
      <span className="theme__mini-sheet">
        <span className="theme__mini-plate">
          <span className="theme__mini-head" />
          <span className="theme__mini-row">
            <span className="theme__mini-cell" />
            <span className="theme__mini-stamp" />
          </span>
          <span className="theme__mini-row">
            <span className="theme__mini-cell theme__mini-cell--short" />
            <span className="theme__mini-stamp theme__mini-stamp--quiet" />
          </span>
          <svg className="theme__mini-chart" viewBox="0 0 96 20" preserveAspectRatio="none" focusable="false">
            <polyline points="0,17 14,12 28,14 42,7 56,10 72,4 96,6" />
          </svg>
        </span>
        <span className="theme__mini-btn" />
      </span>
    </span>
  );
}

/**
 * The accent shown applied, not as a colour chip: the tab a person has open, the button the screen
 * exists for, and the live element on a row, all in that accent, on the appearance in use.
 */
function AccentPreview({ accent, appearance }: { accent: Accent; appearance: Appearance }) {
  return (
    <span className="theme__accentshow" data-theme={appearance} data-accent={accent} aria-hidden="true">
      <span className="theme__accentshow-tabs">
        <span className="theme__accentshow-tab" />
        <span className="theme__accentshow-tab" data-on="true" />
      </span>
      <span className="theme__accentshow-btn" />
      <span className="theme__accentshow-row">
        <span className="theme__accentshow-mark" />
        <span className="theme__accentshow-line" />
        <span className="theme__accentshow-dot" />
      </span>
    </span>
  );
}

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
              <AppearancePreview appearance={name} accent={accent} />
              <span className="theme__name">{t(`theme.name.${name}`)}</span>
              <span className="theme__note">{t(`theme.note.${name}`)}</span>
              {theme === name && (
                <span className="theme__check" aria-hidden="true">
                  <svg viewBox="0 0 12 12" focusable="false">
                    <path d="M2.6 6.3 4.9 8.6 9.4 3.9" />
                  </svg>
                </span>
              )}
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
              <AccentPreview accent={name} appearance={theme} />
              <span className="theme__accentname">{t(`theme.accentName.${name}`)}</span>
              {accent === name && !accentLocked && (
                <span className="theme__check" aria-hidden="true">
                  <svg viewBox="0 0 12 12" focusable="false">
                    <path d="M2.6 6.3 4.9 8.6 9.4 3.9" />
                  </svg>
                </span>
              )}
            </button>
          ))}
        </div>
        <p className="theme__accenthint">{accentLocked ? t('theme.note.reference') : t('theme.accentHint')}</p>
      </div>
    </Card>
  );
}
