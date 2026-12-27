import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent, type SetStateAction } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { DEFAULT_CURRENCY } from '../../../shared/format';
import { queries } from '../../../shared/api/queries';
import type { DocumentDetail } from '../../../shared/api/types';
import { ALL_SITES, useAuth } from '../../../shared/auth/AuthContext';
import { DOCUMENT_DRAFT_FORM_ID, useDocumentDraft } from './useDocumentDraft';
import { useDocumentFormSave } from './useDocumentFormSave';
import type { Values } from './Values';

export interface DocumentFormState {
  typeCode: string; onBehalf: string; siteId: string; summary: string; amount: string;
  currency: string; values: Values; errors: { [key: string]: string };
  hydrated: boolean; draftRestored: boolean;
}

/** Document form state, hydration, draft autosave/restore and save wiring; the page only renders. */
export function useDocumentFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const { profile, activeSite, can } = useAuth();
  const [searchParams] = useSearchParams();
  const fromId = searchParams.get('from');
  const types = useQuery({ queryKey: ['types'], queryFn: queries.types });
  const existing = useQuery({ queryKey: ['document', id], queryFn: () => queries.detail(id!), enabled: editing });
  const duplicateSource = useQuery({ queryKey: ['document', fromId], queryFn: () => queries.detail(fromId!), enabled: !editing && Boolean(fromId) });

  const [form, setForm] = useState<DocumentFormState>(() => ({
    typeCode: '', onBehalf: '',
    siteId: activeSite !== ALL_SITES ? activeSite : (profile?.sites.find((s) => s.isDefault)?.id ?? profile?.sites[0]?.id ?? ''),
    summary: '', amount: '', currency: DEFAULT_CURRENCY, values: {}, errors: {},
    hydrated: false, draftRestored: false,
  }));
  const patch = (part: Partial<DocumentFormState>) => setForm((prev) => ({ ...prev, ...part }));
  const setter = <K extends keyof DocumentFormState>(key: K) =>
    (value: SetStateAction<DocumentFormState[K]>) =>
      setForm((prev) => ({ ...prev, [key]: typeof value === 'function' ? (value as (prev: DocumentFormState[K]) => DocumentFormState[K])(prev[key]) : value }));
  const { typeCode, onBehalf, siteId, summary, amount, currency, values, hydrated, draftRestored } = form;

  const detail: DocumentDetail | undefined = existing.data ?? duplicateSource.data;
  if (detail && !hydrated) {
    patch({
      hydrated: true, typeCode: detail.typeCode, siteId: detail.siteId, summary: detail.summary,
      amount: detail.amount ?? '', currency: detail.currency ?? DEFAULT_CURRENCY,
      values: Object.fromEntries(Object.entries(detail.payload).map(([k, v]) => [k, String(v)])),
    });
  }

  const type = types.data?.items.find((x) => x.code === typeCode);
  // A reference field is written by a system outside Flow, so the person filling the form never sees it.
  const fields = (type?.formSchema.fields ?? []).filter((f) => f.reference !== true);

  useDocumentDraft({
    editing, fromId, profile, types: types.data?.items, fields,
    typeCode, siteId, currency, values, patch,
  });

  const saveInput = { id, version: detail?.version, editing, profile, draftFormId: DOCUMENT_DRAFT_FORM_ID, summary, amount, currency, fields, values, typeCode, siteId, onBehalf, type };
  const { save, guardedSave } = useDocumentFormSave(saveInput, setter('errors'));
  const onTypeChange = (value: string) => patch({ typeCode: value, values: {} });
  const onSubmit = (e: FormEvent) => { e.preventDefault(); guardedSave(false); };

  return {
    editing, profile, can, types, existing, type, fields, form, setter, patch,
    save, guardedSave, onTypeChange, onSubmit, draftRestored,
  };
}
