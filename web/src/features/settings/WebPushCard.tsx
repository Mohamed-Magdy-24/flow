import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, useToast } from '../../design-system/components';
import { useApiError } from '../../shared/hooks/useApiError';
import {
  disableWebPush,
  enableWebPush,
  getWebPushState,
  resyncWebPushSubscription,
  sendTestWebPush,
  WebPushError,
  type PushLocale,
  type WebPushState,
} from '../../shared/push/web-push';
import './WebPushCard.css';

type UiState = WebPushState | 'checking' | 'unknown';

const STATUS_KEY: Record<UiState, string> = {
  checking: 'notifprefs.push.statusChecking',
  unknown: 'notifprefs.push.statusUnknown',
  on: 'notifprefs.push.statusOn',
  off: 'notifprefs.push.statusOff',
  denied: 'notifprefs.push.statusDenied',
  unsupported: 'notifprefs.push.statusUnsupported',
  insecure: 'notifprefs.push.statusInsecure',
  'not-configured': 'notifprefs.push.statusNotConfigured',
};

const HINT_KEY: Partial<Record<UiState, string>> = {
  denied: 'notifprefs.push.deniedHint',
  unsupported: 'notifprefs.push.unsupportedHint',
  insecure: 'notifprefs.push.insecureHint',
  'not-configured': 'notifprefs.push.notConfiguredHint',
};

/**
 * Outside-app notifications for this browser. Mounting only reads state —
 * the worker is registered and permission requested solely from the enable
 * click, so opening this screen never prompts anyone.
 */
export function WebPushCard() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const [state, setState] = useState<UiState>('checking');
  const [busy, setBusy] = useState<'enable' | 'disable' | 'test' | null>(null);
  const locale: PushLocale = i18n.language === 'ar' ? 'ar' : 'en';
  const localeRef = useRef(locale);
  localeRef.current = locale;

  const refresh = useCallback(async () => {
    try {
      const next = await getWebPushState();
      setState(next);
      // Already enabled: re-register the current endpoint (idempotent) so a
      // browser-rotated subscription or a language change heals itself.
      // This never enables anything — it only runs when already on.
      if (next === 'on') await resyncWebPushSubscription(localeRef.current).catch(() => false);
    } catch {
      setState('unknown');
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // The browser rotated the subscription: re-register it under this account.
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      if ((event.data as { type?: string } | null)?.type === 'flow-push-subscription-changed') {
        void resyncWebPushSubscription(localeRef.current).then(refresh, refresh);
      }
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [refresh]);

  const act = async (kind: 'enable' | 'disable' | 'test', run: () => Promise<void>, doneKey: string) => {
    setBusy(kind);
    try {
      await run();
      toast('success', t(doneKey));
    } catch (err) {
      if (err instanceof WebPushError && err.code === 'dismissed') toast('error', t('notifprefs.push.dismissedToast'));
      else if (err instanceof WebPushError) toast('error', t(STATUS_KEY[err.code === 'invalid-subscription' || err.code === 'dismissed' ? 'unknown' : err.code]));
      else toast('error', apiError(err));
    } finally {
      setBusy(null);
      void refresh();
    }
  };

  const hint = HINT_KEY[state];
  return (
    <Card title={t('notifprefs.push.title')}>
      <div className="webpush">
        <p className="webpush__body">{t('notifprefs.push.body')}</p>
        <div className="webpush__row">
          <Badge tone={state === 'on' ? 'success' : state === 'denied' ? 'danger' : 'neutral'}>{t(STATUS_KEY[state])}</Badge>
          <div className="webpush__actions">
            {state === 'on' ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={busy === 'test'}
                  disabled={busy !== null}
                  onClick={() => void act('test', sendTestWebPush, 'notifprefs.push.testToast')}
                >
                  {t('notifprefs.push.test')}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  loading={busy === 'disable'}
                  disabled={busy !== null}
                  onClick={() => void act('disable', disableWebPush, 'notifprefs.push.disabledToast')}
                >
                  {t('notifprefs.push.disable')}
                </Button>
              </>
            ) : (
              <Button
                size="sm"
                loading={busy === 'enable'}
                disabled={busy !== null || state !== 'off'}
                onClick={() => void act('enable', () => enableWebPush(locale), 'notifprefs.push.enabledToast')}
              >
                {t('notifprefs.push.enable')}
              </Button>
            )}
          </div>
        </div>
        {hint && <p className="webpush__hint">{t(hint)}</p>}
      </div>
    </Card>
  );
}
