import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import type { AdminDocType, AdminStep } from '../../../shared/api/types';
import { EMPTY } from './Empty';
import { reconcileStatuses } from './ReconcileStatuses';
import { fromType } from './FromType';
import { keyFromLabel } from './KeyFromLabel';
import { uniqueKey } from './UniqueKey';
import type { EditorField } from './EditorField';
import type { State } from './State';
import type { StatusLabel } from './StatusLabel';
import { docTypeReasons, useDocTypeSaveMutation } from './useDocTypeSaveMutation';
import { useTranslation } from 'react-i18next';

interface DocTypeEditorView { state: State | null; errors: { [key: string]: string } }

export function useDocTypeEditorController({
  id,
  creating,
  existing,
}: {
  id: string;
  creating: boolean;
  allowed: boolean;
  existing: AdminDocType | undefined;
}) {
  const { t } = useTranslation();
  const { state: view, setter } = useViewModelState<DocTypeEditorView>(() => ({
    state: creating ? EMPTY : null, errors: {},
  }));
  const { state, errors } = view;
  const setState = setter('state'); const setErrors = setter('errors');
  if (!creating && existing && !state) setState(fromType(existing));
  const set = (patch: Partial<State>) => setState((current) => current ? { ...current, ...patch } : current);
  const setSteps = (steps: AdminStep[]) => set({ steps, statuses: reconcileStatuses(state?.statuses ?? [], steps.length) });
  const setStep = (i: number, patch: Partial<AdminStep>) => {
    if (!state) return;
    set({ steps: state.steps.map((s, k) => (k === i ? { ...s, ...patch } : s)) });
  };
  const setField = (i: number, patch: Partial<EditorField>) => {
    if (!state) return;
    set({
      fields: state.fields.map((f, k) => (k === i ? { ...f, ...patch } : f)),
      ...(patch.key !== undefined && state.fields[i]?.key ? { approvalFields: state.approvalFields.map((key) => key === state.fields[i]?.key ? patch.key! : key) } : {}),
    });
  };
  const labelPatch = (patch: Partial<EditorField>, f: EditorField): Partial<EditorField> => {
    if (!state || f.keyManual) return patch;
    const base = keyFromLabel(patch.labelEn ?? f.labelEn ?? '') || keyFromLabel(f.labelAr ?? '') || f.key;
    const key = uniqueKey(base, state.fields.filter((x) => x !== f).map((x) => x.key));
    return { ...patch, key, labelKey: `custom.${key}` };
  };
  const keyLocked = (f: EditorField): boolean => Boolean(f.labelKey && !f.labelKey.startsWith('custom.') && !creating && existing?.formSchema.fields.some((x) => x.key === f.key));
  const keyOk = (f: EditorField): boolean => /^[a-z][a-zA-Z0-9]*$/.test(f.key);
  const setStatus = (i: number, patch: Partial<StatusLabel>) => {
    if (!state) return;
    set({ statuses: state.statuses.map((s, k) => (k === i ? { ...s, ...patch } : s)) });
  };
  const save = useDocTypeSaveMutation(state, creating, id, setErrors);
  const reasons = docTypeReasons(state, creating, t);
  return { state, setState, set, setSteps, setStep, setField, labelPatch, keyLocked, keyOk, setStatus, errors, setErrors, save, reasons, valid: reasons.length === 0 };
}
