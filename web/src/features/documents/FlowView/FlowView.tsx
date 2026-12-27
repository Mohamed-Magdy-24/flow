import { useTranslation } from 'react-i18next';
import type { DocumentDetail } from '../../../shared/api/types';
import { useFlowViewData } from './useFlowViewData';
import { FlowBoards, FlowHeader, FlowRail, FlowStats } from './FlowSections';
import '../FlowView.css';
export function FlowView({ doc, lang }: { doc: DocumentDetail; lang: string }) {
  const { t } = useTranslation();
  const data = useFlowViewData(doc, lang);
  return <section className="flow" aria-label={t('flow.title')}>
    <FlowHeader doc={doc} lang={lang} fields={data.fields} dots={data.dots} dotSignature={data.dotSignature} factoryName={data.factoryName} />
    <FlowStats stats={data.stats} approvers={data.approvers} />
    <FlowBoards nodes={data.nodes} edges={data.edges} timelineSteps={data.timelineSteps} rtl={lang === 'ar'} />
    <FlowRail doc={doc} data={data} />
  </section>;
}
