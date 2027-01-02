import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, type Dispatch, type SetStateAction } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../../design-system/components';
import { newIdempotencyKey } from '../../../shared/api/client';
import { queries } from '../../../shared/api/queries';
import { clearDraft } from '../../../shared/drafts/draft-store';
import type { DocumentType, FormField, Profile } from '../../../shared/api/types';
import { useApiError, useFieldErrors } from '../../../shared/hooks/useApiError';
import { parseAmountInput, parseNumberInput } from '../../../shared/numerals';
import type { Values } from './Values';
import { toPayload } from './toPayload';
import { DraftSavedError } from './DraftSavedError';
type SaveInput = {
  id?: string;
  version?: number;
  editing: boolean;
  profile: Profile | null;
  draftFormId: string;
  summary: string;
  amount: string;
  currency: string;
  /** His 17.7: chosen at upload, so it rides only the create body. */
  custody: boolean;
  fields: FormField[];
  values: Values;
  typeCode: string;
  siteId: string;
  onBehalf: string;
  type?: DocumentType;
};

function validateForm({ t, input }: { t: ReturnType<typeof useTranslation>['t']; input: SaveInput }): {[key: string]: string} {
  const { summary, amount, currency, type, fields, values } = input;
  const errors: {[key: string]: string} = {};
  if (summary.trim().length < 3) errors.summary = t('errors.field.required');
  if (amount.trim() === '') {
    if (type?.formSchema.amountRequired) errors.amount = t('errors.field.required');
  } else if (!parseAmountInput(amount)) errors.amount = t('errors.field.number');
  if (amount.trim() !== '' && !/^[A-Z]{3}$/.test(currency)) errors.currency = t('errors.field.invalid');
  for (const field of fields) {
    const raw = (values[field.key] ?? '').trim();
    if (field.required && raw === '') errors[field.key] = t('errors.field.required');
    else if (field.type === 'number' && raw !== '' && parseNumberInput(raw) === null) errors[field.key] = t('errors.field.number');
  }
  return errors;
}

export function useDocumentFormSave(input: SaveInput, setErrors: Dispatch<SetStateAction<{[key: string]: string}>>) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const apiError = useApiError();
  const fieldErrors = useFieldErrors();
  const submitLock = useRef(false);
  const createKey = useRef<{ body: string; key: string } | null>(null);
  const save = useMutation({
    mutationFn: async (submitAfter: boolean) => {
      const body = {
        summary: input.summary.trim(),
        amount: input.amount.trim() === '' ? null : (parseAmountInput(input.amount) ?? input.amount.trim()),
        currency: input.amount.trim() === '' ? null : input.currency,
        payload: toPayload(input.fields, input.values),
      };
      let docId = input.id;
      let version = input.version ?? 0;
      if (input.editing) {
        await queries.patchDocument(input.id, { ...body, version });
        version += 1;
      } else {
        const createBody = { ...body, typeCode: input.typeCode, siteId: input.siteId, ...(input.onBehalf ? { onBehalfOfId: input.onBehalf } : {}), ...(input.custody ? { custody: true } : {}) };
        const fingerprint = JSON.stringify(createBody);
        if (createKey.current?.body !== fingerprint) createKey.current = { body: fingerprint, key: newIdempotencyKey() };
        const created = await queries.createDocument(createBody, createKey.current.key);
        docId = created.id;
        version = created.version;
      }
      if (submitAfter) {
        try {
          await queries.submitDocument(docId, version);
        } catch (reason) {
          throw new DraftSavedError(docId!, reason);
        }
      }
      return docId!;
    },
    onSuccess: async (docId) => {
      if (!input.editing && input.profile?.id) clearDraft(input.profile.id, input.draftFormId);
      await queryClient.invalidateQueries();
      toast('success', t('actions.done'));
      navigate(`/documents/${docId}`);
    },
    onError: (err) => {
      if (err instanceof DraftSavedError) {
        void queryClient.invalidateQueries();
        const needs = input.type?.minAttachments ?? 0;
        toast('error', needs > 0 ? t('docadmin.needsAttachments', { count: needs }) : apiError(err.reason));
        navigate(`/documents/${err.docId}`);
      } else {
        setErrors(fieldErrors(err));
        toast('error', apiError(err));
      }
    },
  });
  const guardedSave = (submitAfter: boolean) => {
    if (submitLock.current || save.isPending) return;
    const found = validateForm({ t, input });
    setErrors(found);
    if (Object.keys(found).length > 0) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    submitLock.current = true;
    save.mutate(submitAfter, { onSettled: () => { submitLock.current = false; } });
  };
  return { save, guardedSave };
}
