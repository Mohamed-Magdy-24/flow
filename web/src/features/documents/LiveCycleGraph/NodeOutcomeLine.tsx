import { useTranslation } from 'react-i18next';
import { type NodeOutcome } from './nodeOutcome';
import { elapsedText } from './elapsedText';

/**
 * The result inside the node, as his part 4 asks: the state word, who received it, what was sent
 * back, how many said yes and how many said no, and — while it runs — a timer counting up.
 */
export function NodeOutcomeLine({ outcome, now }: { outcome: NodeOutcome; now: number }) {
  const { t } = useTranslation();
  const timer = outcome.since
    ? elapsedText(now - Date.parse(outcome.since), (key, n) => t(`canvas.dur.${key}`, { n }))
    : null;
  const sent = outcome.decision
    ? `${t(`canvas.decision.${outcome.decision}`, { defaultValue: outcome.decision })}${outcome.sent ? ` · ${outcome.sent}` : ''}`
    : outcome.sent;
  return (
    <span className="lgraph__outcome">
      <em className="lgraph__outcome-state">{t(outcome.stateKey)}</em>
      {outcome.received.length > 0 && (
        <span>{t('canvas.nodeReceived', { names: outcome.received.join(t('canvas.nameSeparator')) })}</span>
      )}
      {sent && <span className="lgraph__outcome-sent">{sent}</span>}
      {outcome.yes + outcome.no > 0 && <span>{t('canvas.nodeTally', { yes: outcome.yes, no: outcome.no })}</span>}
      {timer && <span className="lgraph__outcome-timer">{t('canvas.nodeRunningFor', { time: timer })}</span>}
    </span>
  );
}
