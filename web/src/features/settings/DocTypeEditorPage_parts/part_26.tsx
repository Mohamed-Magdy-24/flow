import type { TFunction } from 'i18next';
import type { PayloadDto } from '../../../shared/payload';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../../design-system/components';
import { api } from '../../../shared/api/client';
import { useApiError, useFieldErrors } from '../../../shared/hooks/useApiError';
import { CORE_APPROVAL_KEYS } from './part_10';
import type { State } from './part_7';

export function useDocTypeSaveMutation(state: State | null, creating: boolean, id: string, setErrors: (next: {[key: string]: string}) => void) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const fieldErrors = useFieldErrors();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => {
      if (!state) return Promise.resolve();
      const body = {
        nameEn: state.nameEn.trim(), nameAr: state.nameAr.trim(), creatorRoles: state.creatorRoles,
        amountRequired: state.amountRequired, minAttachments: state.minAttachments, enabled: state.enabled,
        terminalState: state.terminalState, requiresSignature: state.requiresSignature, allowSelfPayment: state.allowSelfPayment,
        approvalFields: state.approvalFields.filter((key) => CORE_APPROVAL_KEYS.includes(key) || state.fields.some((f) => f.key === key && !f.reference)),
        fields: state.fields.map((f) => ({ key: f.key, type: f.type, required: f.required, labelKey: f.labelKey || `custom.${f.key}`, labelEn: f.labelEn?.trim(), labelAr: f.labelAr?.trim(), ...(f.type === 'select' ? { options: f.options ?? [] } : {}), ...(f.maxLength ? { maxLength: f.maxLength } : {}), ...(f.reference ? { reference: true } : {}) })),
        attachmentSlots: state.attachmentSlots.map((slot) => ({ key: slot.key.trim(), nameEn: slot.nameEn.trim(), nameAr: slot.nameAr.trim(), required: slot.required })),
        signaturePlacements: state.signaturePlacements,
        steps: state.steps.map((step) => ({ roleCode: step.assigneeUserId ? null : step.roleCode, assigneeUserId: step.assigneeUserId ?? null, resolver: step.assigneeUserId ? 'fixed_role' : step.resolver, actionKind: step.actionKind, returnTo: step.returnTo, requiresSignature: step.requiresSignature })),
        statuses: state.statuses.map((x) => ({ code: x.code, nameEn: x.nameEn?.trim() || null, nameAr: x.nameAr?.trim() || null })),
      };
      return creating ? api('/admin/document-types', { method: 'POST', body: { ...body, code: state.code } }) : api(`/admin/document-types/${id}`, { method: 'PUT', body });
    },
    onSuccess: async () => {
      toast('success', creating ? t('docadmin.created') : t('docadmin.saved'));
      await queryClient.invalidateQueries({ queryKey: ['admin-doc-types'] });
      await queryClient.invalidateQueries({ queryKey: ['types'] });
      navigate('/settings/document-types');
    },
    onError: (e) => { setErrors(fieldErrors(e)); toast('error', apiError(e)); },
  });
}

export function docTypeReasons(state: State | null, creating: boolean, t: TFunction<'translation', undefined>) {
  if (!state) return [];
  const reasons: string[] = [];
  if (creating && !/^[A-Z]{2,6}$/.test(state.code)) reasons.push(t('docadmin.reason.code'));
  if (state.nameEn.trim().length < 2) reasons.push(t('docadmin.reason.nameEn'));
  if (state.nameAr.trim().length < 2) reasons.push(t('docadmin.reason.nameAr'));
  if (state.steps.length === 0) reasons.push(t('docadmin.reason.steps'));
  if (state.creatorRoles.length === 0) reasons.push(t('docadmin.reason.roles'));
  state.fields.forEach((f, i) => {
    if (!/^[a-z][a-zA-Z0-9]*$/.test(f.key)) reasons.push(t('docadmin.reason.fieldKey', { n: i + 1 }));
    else if (!f.labelEn?.trim() || !f.labelAr?.trim()) reasons.push(t('docadmin.reason.fieldLabels', { n: i + 1 }));
    else if (f.type === 'select' && (f.options?.length ?? 0) === 0) reasons.push(t('docadmin.reason.fieldSelect', { n: i + 1 }));
  });
  if (new Set(state.fields.map((f) => f.key)).size !== state.fields.length) reasons.push(t('docadmin.reason.duplicateKey'));
  return reasons;
}
