import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { DocumentDetail } from '../../shared/api/types';
import { iso } from '../../shared/bidi';
import { PaperProgressBlocker } from './PaperProgressBlocker';
import { documentStatusView } from './documentStatusView';
import './CycleMap.css';

interface Props {
  doc: DocumentDetail;
}

/**
 * The cycle the paper is walking, drawn as the thing it is: stages in the order the cycle defines
 * them, the role each stage belongs to, the person holding it, and the branch a return takes. The
 * paper's live position is the stage marked "now", and the edge arriving at it carries a travelling
 * dash - motion that means "this is where it is going", not decoration.
 *
 * Everything on it comes from the document: the stages from its workflow, the holders from its step
 * records, the states from its decisions. Nothing is assumed about how many stages there are.
 */
export function CycleMap({ doc }: Props) {
  const { t } = useTranslation();
  const stages = [...doc.workflowSteps].sort((a, b) => a.stepNo - b.stepNo);
  const decisions = new Map(doc.steps.filter((s) => s.decision).map((s) => [s.step_no, s]));
  const statusView = documentStatusView(doc.status, doc.currentStep);
  const finished = statusView.finished;
  const at = finished ? null : statusView.currentStage;
  const roleName = (stage: { roleCode: string | null; assigneeName?: string | null }) => stage.assigneeName ?? (stage.roleCode ? t(`roles.${stage.roleCode}`, { defaultValue: stage.roleCode }) : '');

  return (
    <section className="cycle" aria-label={t('flow.cycleTitle')}>
      <header className="cycle__head">
        <span className="eyebrow">{t('flow.cycleTitle')}</span>
        <span className="cycle__count">{t('flow.stageOf', { n: at ?? stages.length, total: stages.length })}</span>
      </header>
      <PaperProgressBlocker doc={doc} />
      <ol className="cycle__track">
        {stages.map((stage, index) => {
          const decision = decisions.get(stage.stepNo);
          const done = decision?.decision === 'approved' || finished;
          const now = at === stage.stepNo;
          const state = done && !now ? 'done' : now ? 'now' : 'ahead';
          return (
            <li key={stage.stepNo} className={`cycle__item cycle__item--${state}`} style={{ '--i': index } as CSSProperties}>
              {index > 0 && <span className={`cycle__link${now ? ' cycle__link--flow' : done ? ' cycle__link--done' : ''}`} aria-hidden="true" />}
              <div className="cycle__node">
                <span className="cycle__no">{String(stage.stepNo).padStart(2, '0')}</span>
                <span className="cycle__role">{roleName(stage)}</span>
                <span className="cycle__who">
                  {now
                    ? decision?.assignee_name
                      ? iso(decision.assignee_name)
                      : t('flow.holdingNow')
                    : done && decision?.assignee_name
                      ? iso(decision.assignee_name)
                      : t('flow.notReached')}
                </span>
                {stage.requiresSignature ? <span className="cycle__flag">{t('flow.signs')}</span> : null}
              </div>
              {stage.returnTo === 'accounts_admin' && stage.stepNo > 1 ? (
                <span className="cycle__branch" title={t('flow.returnsToAccounts')}>
                  <span className="cycle__branchdot" aria-hidden="true" />
                  {t('flow.returnsShort')}
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
