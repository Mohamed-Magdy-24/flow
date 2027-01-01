import type { TFunction } from 'i18next';
import { Card } from '../../../../design-system/components';
import { type Issue } from './Issue';

interface Props {
  issues: readonly Issue[];
  labels: { [nodeId: string]: { en: string; ar: string } };
  ar: boolean;
  t: TFunction;
}

/**
 * What the board still needs, in two lists that mean different things: a refusal is why it cannot run,
 * a warning is what it expects from outside itself - a webhook payload that must carry the paper. A board
 * that saved is not a board that was refused, so they never share a heading.
 */
export function IssueCards({ issues, labels, ar, t }: Props) {
  const line = (issue: Issue, index: number) => (
    <li key={`${issue.code}-${index}`}>
      <strong>{issue.nodeId ? labels[issue.nodeId]?.[ar ? 'ar' : 'en'] ?? issue.nodeId : t('automation.canvas.wholeWorkflow')}</strong>
      {': '}
      {t(`errors.detail.${issue.code}`, { defaultValue: issue.code })}
    </li>
  );
  const refusals = issues.filter((issue) => issue.severity !== 'warning');
  const warnings = issues.filter((issue) => issue.severity === 'warning');
  return (
    <>
      {refusals.length > 0 && <Card title={t('automation.canvas.refusals')}><ul className="automation__issues">{refusals.map(line)}</ul></Card>}
      {warnings.length > 0 && <Card title={t('automation.canvas.warnings')}><ul className="automation__issues">{warnings.map(line)}</ul></Card>}
    </>
  );
}
