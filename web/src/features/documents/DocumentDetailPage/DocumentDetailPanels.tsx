import { useTranslation } from 'react-i18next';
import { Tabs } from '../../../design-system/components';
import type { DocumentDetail, FieldDefinition, FormField } from '../../../shared/api/types';
import { PaperCard } from '../../tracking/PaperCard';
import { MovementsCard } from '../../tracking/MovementsCard';
import { FlowView } from '../FlowView';
import { CycleMap } from '../CycleMap';
import { LiveCycleGraph } from '../LiveCycleGraph';
import { LinkedPapersCard } from '../LinkedPapersCard';
import { AttachmentsPanel } from '../AttachmentsPanel';
import { ChatPanel } from '../ChatPanel';
import { PaperExtrasPanel } from '../PaperExtrasPanel';
import { OpenReceiptsCard } from '../OpenReceiptsCard';
import { ReferencesCard, SystemUpdates } from '../ReferenceCard';
import { Details } from './Details';
import { WhereNow } from './WhereNow';
import { TrailCard } from './TrailCard';
import { ArchiveLinks } from './ArchiveLinks';
import { Timeline } from './Timeline';
import { Handover } from './Handover';
export function DocumentDetailPanels({ doc, id, tab, setTab, lang, fields, typeFields, can }: {
  doc: DocumentDetail; id: string; tab: string; setTab: (value: string) => void; lang: string; fields: FieldDefinition[];
  typeFields: FormField[]; can: (action: string) => boolean;
}) {
  const { t } = useTranslation();
  const allFields = typeFields.map((field) => ({ ...field, labelKey: field.labelKey ?? `custom.${field.key}`, labelEn: field.labelEn ?? null, labelAr: field.labelAr ?? null, options: field.options ?? [] }));
  return <>
    <Tabs active={tab} onChange={setTab} items={[
      { id: 'flow', label: t('detail.tabs.flow') }, { id: 'details', label: t('detail.tabs.details') }, { id: 'attachments', label: t('detail.tabs.attachments') },
      ...(doc.actions.chat === false ? [] : [{ id: 'chat', label: t('detail.tabs.chat') }]), { id: 'timeline', label: t('detail.tabs.timeline') }, { id: 'handover', label: t('detail.tabs.handover') },
    ]} />
    {tab === 'flow' && <><LiveCycleGraph doc={doc} /><CycleMap doc={doc} /><FlowView doc={doc} lang={lang} /></>}
    {tab === 'details' && <Details doc={doc} lang={lang} fields={fields} allFields={allFields} />}
    {tab === 'details' && <PaperExtrasPanel documentId={id} />}
    {tab === 'details' && doc.references.length > 0 && <ReferencesCard doc={doc} lang={lang} />}
    {tab === 'details' && <LinkedPapersCard documentId={doc.id} />}
    {tab === 'details' && doc.where && <WhereNow where={doc.where} />}
    {tab === 'details' && can('documents.openReceipts') && <OpenReceiptsCard documentId={doc.id} />}
    {tab === 'details' && (can('tracking') || can('tracking.transfer')) && <PaperCard documentId={doc.id} />}
    {tab === 'details' && can('tracking') && <MovementsCard documentId={doc.id} lang={lang} />}
    {tab === 'details' && can('tracking') && <TrailCard documentId={doc.id} />}
    {tab === 'details' && can('archive') && <ArchiveLinks documentId={doc.id} />}
    {doc.actions.submit && (doc.minAttachments ?? 0) > 0 && <div className="field__hint" style={{ marginBlock: 'var(--space-2)' }}>{t('docadmin.attachmentsNeeded', { count: doc.minAttachments })}</div>}
    {tab === 'attachments' && <AttachmentsPanel documentId={id} slots={doc.attachmentSlots ?? []} />}
    {tab === 'chat' && doc.actions.chat !== false && <ChatPanel documentId={id} />}
    {tab === 'timeline' && doc.systemEvents.length > 0 && <SystemUpdates doc={doc} lang={lang} />}
    {tab === 'timeline' && <Timeline doc={doc} />}
    {tab === 'handover' && <Handover doc={doc} />}
  </>;
}
