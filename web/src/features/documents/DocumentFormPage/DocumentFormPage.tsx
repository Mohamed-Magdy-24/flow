import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { EmptyState, QueryError, SkeletonRows } from '../../../design-system/components';
import { DocumentFormContent } from './DocumentFormContent';
import { useDocumentFormPage } from './useDocumentFormPage';

export function DocumentFormPage() {
  const { t } = useTranslation();
  const model = useDocumentFormPage();
  const { editing, types, existing, form, setter } = model;

  if (types.isLoading || (editing && existing.isLoading)) return <SkeletonRows label={t('common.loading')} />;
  if (types.isError) return <QueryError onRetry={() => { void types.refetch(); }} />;
  if (!editing && types.data!.items.length === 0) return <EmptyState title={t('documents.noTypes')} />;

  return <DocumentFormContent
    editing={editing}
    typeCode={form.typeCode}
    siteId={form.siteId}
    onBehalf={form.onBehalf}
    types={types.data!.items}
    type={model.type}
    fields={model.fields}
    profile={model.profile}
    summary={form.summary}
    amount={form.amount}
    currency={form.currency}
    custody={form.custody}
    values={form.values}
    errors={form.errors}
    draftRestored={form.draftRestored}
    savePending={model.save.isPending}
    canCreateOnBehalf={model.can('documents.createOnBehalf')}
    onTypeChange={model.onTypeChange}
    setSiteId={setter('siteId')}
    setOnBehalf={setter('onBehalf')}
    setSummary={setter('summary')}
    setAmount={setter('amount')}
    setCustody={setter('custody')}
    setCurrency={setter('currency')}
    setValues={setter('values')}
    setErrors={setter('errors')}
    onSubmit={model.onSubmit as (event: FormEvent<HTMLFormElement>) => void}
    onSubmitDocument={() => model.guardedSave(true)}
  />;
}
