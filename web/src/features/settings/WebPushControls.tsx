import type { TFunction } from 'i18next';
import { Badge, Button } from '../../design-system/components';
import type { WebPushState } from '../../shared/push/web-push';

type UiState = WebPushState | 'checking' | 'unknown';
type BusyAction = 'enable' | 'disable' | 'test' | null;

export function WebPushControls({ state, busy, statusText, hint, t, onEnable, onDisable, onTest }: {
  state: UiState;
  busy: BusyAction;
  statusText: string;
  hint?: string;
  t: TFunction;
  onEnable: () => void;
  onDisable: () => void;
  onTest: () => void;
}) {
  return (
    <div className="webpush">
      <p className="webpush__body">{t('notifprefs.push.body')}</p>
      <div className="webpush__row">
        <Badge tone={state === 'on' ? 'success' : state === 'denied' ? 'danger' : 'neutral'}>{statusText}</Badge>
        <div className="webpush__actions">
          {state === 'on' ? (
            <>
              <Button variant="secondary" size="sm" loading={busy === 'test'} disabled={busy !== null} onClick={onTest}>{t('notifprefs.push.test')}</Button>
              <Button variant="ghost" size="sm" loading={busy === 'disable'} disabled={busy !== null} onClick={onDisable}>{t('notifprefs.push.disable')}</Button>
            </>
          ) : (
            <Button size="sm" loading={busy === 'enable'} disabled={busy !== null || state !== 'off'} onClick={onEnable}>{t('notifprefs.push.enable')}</Button>
          )}
        </div>
      </div>
      {hint && <p className="webpush__hint">{t(hint)}</p>}
    </div>
  );
}
