import { FactoryScope } from '../../../layout/FactoryScope';
import { PageHeader } from '../../../layout/PageHeader';
import { ApprovalDialogs } from './ApprovalDialogs';
import { ApprovalInboxList, ApprovalKanban, ApprovalsViewTabs, ReturnedToRelay } from './ApprovalViews';
import { useApprovalsPage } from './useApprovalsPage';

export function ApprovalsPage() {
  const model = useApprovalsPage();
  const { t, ui, patch } = model;
  return (
    <>
      <FactoryScope />
      <PageHeader title={t('approvals.title')} subtitle={t('approvals.subtitle')} />
      {model.relayDocs.length > 0 && <ReturnedToRelay docs={model.relayDocs} />}
      <ApprovalsViewTabs view={model.view} onView={(v) => model.setParams(new URLSearchParams({ view: v }))} />
      {model.view === 'list' ? <ApprovalInboxList
        data={model.inbox.data}
        loading={model.inbox.isLoading}
        error={model.inbox.isError}
        selected={ui.selected}
        bulkAllowed={model.can('approvals.bulkApprove')}
        checkingSignature={ui.checkingSignature}
        onRetry={() => void model.inbox.refetch()}
        onPage={(page) => model.setParams(new URLSearchParams({ view: 'list', page: String(page) }))}
        onToggle={model.toggle}
        onToggleAll={model.toggleAll}
        onApprove={() => void model.openBulkApprove()}
        onClear={() => patch({ selected: new Set() })}
      /> : <ApprovalKanban
        roles={model.stageRoles}
        byStage={model.byStage}
        loading={model.pipeline.isLoading}
        error={model.pipeline.isError}
        approvedTotal={model.approved.isSuccess ? model.approved.data.total : undefined}
        onRetry={() => void model.pipeline.refetch()}
        typeName={model.typeName}
      />}
      <ApprovalDialogs
        promptSignature={ui.promptSignature}
        confirmBulk={ui.confirmBulk}
        selectedCount={ui.selected.size}
        signatureDraft={ui.signatureDraft}
        selectedDocs={model.selectedDocs}
        savingSignature={model.saveSignature.isPending}
        approvingBulk={model.bulk.isPending}
        onCloseSignature={() => patch({ promptSignature: false })}
        onCloseBulk={() => patch({ confirmBulk: false })}
        onSignatureChange={(signatureDraft) => patch({ signatureDraft })}
        onSaveSignature={() => model.saveSignature.mutate()}
        onApproveBulk={() => { patch({ confirmBulk: false }); model.bulk.mutate(model.selectedDocs); }}
      />
    </>
  );
}
