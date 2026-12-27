import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router-dom';
import { EmptyState, QueryError, SkeletonRows } from '../../../design-system/components';
import { DEFAULT_CURRENCY } from '../../../shared/format';
import { queries } from '../../../shared/api/queries';
import type { DocumentDetail, FormField } from '../../../shared/api/types';
import { ALL_SITES, useAuth } from '../../../shared/auth/AuthContext';
import { DocumentFormContent } from './part_4';
import { useDocumentFormSave } from './part_5';
import { loadDraft, useAutosaveDraft } from '../../../shared/drafts/draft-store';
import { Values } from './part_1';

export function DocumentFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const { t } = useTranslation();
  const { profile, activeSite, can } = useAuth();

  const [searchParams] = useSearchParams();
  const fromId = searchParams.get('from');
  const types = useQuery({ queryKey: ['types'], queryFn: queries.types });
  const existing = useQuery({ queryKey: ['document', id], queryFn: () => queries.detail(id!), enabled: editing });
  const duplicateSource = useQuery({ queryKey: ['document', fromId], queryFn: () => queries.detail(fromId!), enabled: !editing && Boolean(fromId) });

  const [typeCode, setTypeCode] = useState('');
  const [onBehalf, setOnBehalf] = useState('');
  const [siteId, setSiteId] = useState(() => (activeSite !== ALL_SITES ? activeSite : (profile?.sites.find((s) => s.isDefault)?.id ?? profile?.sites[0]?.id ?? '')));
  const [summary, setSummary] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY);
  const [values, setValues] = useState<Values>({});
  const [errors, setErrors] = useState<{[key: string]: string}>({});
  const [hydrated, setHydrated] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);

  const detail: DocumentDetail | undefined = existing.data ?? duplicateSource.data;
  if (detail && !hydrated) {
    setHydrated(true);
    setTypeCode(detail.typeCode);
    setSiteId(detail.siteId);
    setSummary(detail.summary);
    setAmount(detail.amount ?? '');
    setCurrency(detail.currency ?? DEFAULT_CURRENCY);
    setValues(Object.fromEntries(Object.entries(detail.payload).map(([k, v]) => [k, String(v)])));
  }

  const type = types.data?.items.find((x) => x.code === typeCode);
  // A reference field is written by a system outside Flow, so the person filling the form never sees it.
  const fields = (type?.formSchema.fields ?? []).filter((f) => f.reference !== true);

  // Autosave, non-sensitive choices only: the paper type, factory and
  // currency, plus select/date answers. The summary, the amount and every
  // written or numeric field stay off the device -- they are the paper's
  // content, and localStorage is readable by anyone holding it unlocked.
  const draftFormId = 'document-new';
  const draftAllowedKeys = useMemo(() => {
    const keys = ['typeCode', 'siteId', 'currency'];
    for (const item of types.data?.items ?? [])
      for (const f of item.formSchema.fields) if (f.type === 'select' || f.type === 'date') keys.push(`field:${f.key}`);
    return keys;
  }, [types.data]);
  const draftValues = useMemo(() => {
    const out: {[key: string]: string} = { typeCode, siteId, currency };
    for (const f of fields) if (f.type === 'select' || f.type === 'date') out[`field:${f.key}`] = values[f.key] ?? '';
    return out;
    // fields is derived from typeCode, already a dependency through it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeCode, siteId, currency, values]);
  useAutosaveDraft({
    userId: profile?.id ?? '',
    formId: draftFormId,
    values: draftValues,
    allowedKeys: draftAllowedKeys,
    enabled: !editing && !fromId && Boolean(profile?.id),
  });
  const draftRestoreTried = useRef(false);
  useEffect(() => {
    if (editing || fromId || !profile?.id || !types.data || draftRestoreTried.current) return;
    draftRestoreTried.current = true;
    const draft = loadDraft(profile.id, draftFormId, draftAllowedKeys);
    if (!draft) return;
    if (draft.typeCode && types.data.items.some((x) => x.code === draft.typeCode)) setTypeCode(draft.typeCode);
    if (draft.siteId && profile.sites.some((x) => x.id === draft.siteId)) setSiteId(draft.siteId);
    if (draft.currency) setCurrency(draft.currency);
    const restoredValues = Object.fromEntries(
      Object.entries(draft).filter(([k]) => k.startsWith('field:')).map(([k, v]) => [k.slice('field:'.length), v]),
    );
    if (Object.keys(restoredValues).length > 0) setValues(restoredValues);
    setDraftRestored(true);
  }, [editing, fromId, profile, types.data, draftAllowedKeys]);

  const saveInput = { id, version: detail?.version, editing, profile, draftFormId, summary, amount, currency, fields, values, typeCode, siteId, onBehalf, type };
  const { save, guardedSave } = useDocumentFormSave(saveInput, setErrors);
  const onTypeChange = (value: string) => { setTypeCode(value); setValues({}); };

  if (types.isLoading || (editing && existing.isLoading)) return <SkeletonRows label={t('common.loading')} />;
  if (types.isError) return <QueryError onRetry={() => { void types.refetch(); }} />;
  if (!editing && types.data!.items.length === 0) return <EmptyState title={t('documents.noTypes')} />;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    guardedSave(false);
  };

  return <DocumentFormContent
    editing={editing}
    typeCode={typeCode}
    siteId={siteId}
    onBehalf={onBehalf}
    types={types.data!.items}
    type={type}
    fields={fields}
    profile={profile}
    summary={summary}
    amount={amount}
    currency={currency}
    values={values}
    errors={errors}
    draftRestored={draftRestored}
    savePending={save.isPending}
    canCreateOnBehalf={can('documents.createOnBehalf')}
    onTypeChange={onTypeChange}
    setSiteId={setSiteId}
    setOnBehalf={setOnBehalf}
    setSummary={setSummary}
    setAmount={setAmount}
    setCurrency={setCurrency}
    setValues={setValues}
    setErrors={setErrors}
    onSubmit={onSubmit}
    onSubmitDocument={() => guardedSave(true)}
  />;
}
