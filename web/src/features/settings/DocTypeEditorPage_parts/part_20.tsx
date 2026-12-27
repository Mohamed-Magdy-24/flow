import { useState } from 'react';
import type { AdminDocType, AdminStep } from '../../../shared/api/types';
import { EMPTY } from './part_11';
import { move } from './part_12';
import { reconcileStatuses } from './part_13';
import { fromType } from './part_14';
import { keyFromLabel } from './part_17';
import { uniqueKey } from './part_18';
import type { EditorField } from './part_6';
import type { State } from './part_7';
import type { StatusLabel } from './part_5';
import { docTypeReasons, useDocTypeSaveMutation } from './part_26';
import { useTranslation } from 'react-i18next';

export function useDocTypeEditorController({
  id,
  creating,
  allowed,
  existing,
}: {
  id: string;
  creating: boolean;
  allowed: boolean;
  existing: AdminDocType | undefined;
}) {
  const { t } = useTranslation();
  const [state, setState] = useState<State | null>(creating ? EMPTY : null);
  const [errors, setErrors] = useState<{[key: string]: string}>({});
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
