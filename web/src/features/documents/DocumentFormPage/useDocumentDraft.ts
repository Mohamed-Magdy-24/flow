import { useEffect, useMemo, useRef } from 'react';
import type { DocumentType, FormField, Profile } from '../../../shared/api/types';
import { loadDraft, useAutosaveDraft } from '../../../shared/drafts/draft-store';
import type { DocumentFormState } from './useDocumentFormPage';
import type { Values } from './Values';

export const DOCUMENT_DRAFT_FORM_ID = 'document-new';

interface DocumentDraftInput {
  editing: boolean;
  fromId: string | null;
  profile: Profile | null;
  types: DocumentType[] | undefined;
  fields: FormField[];
  typeCode: string;
  siteId: string;
  currency: string;
  values: Values;
  patch: (part: Partial<DocumentFormState>) => void;
}

/**
 * Draft autosave and restore, non-sensitive choices only: the paper type, factory and
 * currency, plus select/date answers. The summary, the amount and every written or
 * numeric field stay off the device -- they are the paper's content, and localStorage
 * is readable by anyone holding it unlocked.
 */
export function useDocumentDraft(input: DocumentDraftInput) {
  const { editing, fromId, profile, types, fields, typeCode, siteId, currency, values, patch } = input;
  const draftAllowedKeys = useMemo(() => {
    const keys = ['typeCode', 'siteId', 'currency'];
    for (const item of types ?? [])
      for (const f of item.formSchema.fields) if (f.type === 'select' || f.type === 'date') keys.push(`field:${f.key}`);
    return keys;
  }, [types]);
  const draftValues = useMemo(() => {
    const out: { [key: string]: string } = { typeCode, siteId, currency };
    for (const f of fields) if (f.type === 'select' || f.type === 'date') out[`field:${f.key}`] = values[f.key] ?? '';
    return out;
    // fields is derived from typeCode, already a dependency through it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeCode, siteId, currency, values]);
  useAutosaveDraft({
    userId: profile?.id ?? '',
    formId: DOCUMENT_DRAFT_FORM_ID,
    values: draftValues,
    allowedKeys: draftAllowedKeys,
    enabled: !editing && !fromId && Boolean(profile?.id),
  });
  const draftRestoreTried = useRef(false);
  useEffect(() => {
    if (editing || fromId || !profile?.id || !types || draftRestoreTried.current) return;
    draftRestoreTried.current = true;
    const draft = loadDraft(profile.id, DOCUMENT_DRAFT_FORM_ID, draftAllowedKeys);
    if (!draft) return;
    const restored: Partial<DocumentFormState> = { draftRestored: true };
    if (draft.typeCode && types.some((x) => x.code === draft.typeCode)) restored.typeCode = draft.typeCode;
    if (draft.siteId && profile.sites.some((x) => x.id === draft.siteId)) restored.siteId = draft.siteId;
    if (draft.currency) restored.currency = draft.currency;
    const restoredValues = Object.fromEntries(
      Object.entries(draft).filter(([k]) => k.startsWith('field:')).map(([k, v]) => [k.slice('field:'.length), v]),
    );
    if (Object.keys(restoredValues).length > 0) restored.values = restoredValues;
    patch(restored);
  }, [editing, fromId, profile, types, draftAllowedKeys, patch]);
}
