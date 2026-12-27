import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../../design-system/components';
import { queries } from '../../../shared/api/queries';
import type { IntegrationDetail } from '../../../shared/api/types';
import { useApiError } from '../../../shared/hooks/useApiError';
import { DestinationStatus, destinationRefFromPayload } from '../destinations/destinationDto';

export function useIntegrationConnectionActions(
  selectedId: string | null,
  endpoint: { url: string; method: string; bodyTemplate: string; timeoutMs: string; secret: string; cycleNodeId: string },
  setEndpoint: (next: typeof endpoint) => void,
  setIssuedToken: (next: string | null) => void,
  setTestResult: (next: string | null) => void,
  setConfirmRevoke: (next: boolean) => void,
  setSelectedId: (next: string | null) => void,
  refresh: () => Promise<void>,
) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const addEndpoint = useMutation({
    mutationFn: () => queries.addIntegrationEndpoint(selectedId!, {
      direction: 'outbound', url: endpoint.url, method: endpoint.method as 'POST', headers: {},
      bodyTemplate: endpoint.bodyTemplate || null, timeoutMs: Number(endpoint.timeoutMs) || 10_000,
      secret: endpoint.secret || null, cycleNodeId: endpoint.cycleNodeId || null,
    }),
    onSuccess: async (saved) => {
      setEndpoint({ url: '', method: 'POST', bodyTemplate: '', timeoutMs: '10000', secret: '', cycleNodeId: '' });
      const destination = destinationRefFromPayload(saved.destination);
      const waiting = destination && destination.status !== DestinationStatus.Approved;
      toast('success', waiting ? t('destinations.endpointWaiting') : t('settings.saved'));
      await refresh();
    },
    onError: (e) => toast('error', apiError(e)),
  });
  const issueToken = useMutation({
    mutationFn: () => queries.issueIntegrationToken(selectedId!, { label: `${i18n.language}-${Date.now()}` }),
    onSuccess: async (r) => { setIssuedToken(r.token); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const test = useMutation({
    mutationFn: () => queries.testIntegration(selectedId!),
    onSuccess: async (r) => { setTestResult(r.ok ? t('integrations.testOk', { ms: r.latencyMs }) : t('integrations.testFailed', { error: r.error ?? '' })); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const revoke = useMutation({
    mutationFn: () => queries.revokeIntegration(selectedId!),
    onSuccess: async () => { setConfirmRevoke(false); setSelectedId(null); toast('success', t('integrations.revokedNotice')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  return { addEndpoint, issueToken, test, revoke };
}

export function useIntegrationMappingActions(
  selectedId: string | null,
  detailData: IntegrationDetail | undefined,
  isAdmin: boolean,
  profileId: string | undefined,
  mapping: { targetKind: 'create_document' | 'change_status'; typeCode: string; siteId: string; userId: string; statusCode: string; idempotencyField: string; required: string; fieldMap: string },
  setMapping: (next: typeof mapping) => void,
  refresh: () => Promise<void>,
) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const addMapping = useMutation({
    mutationFn: () => {
      const personal = Boolean(detailData?.siteId) && !isAdmin;
      const targetKind = personal ? 'create_document' as const : mapping.targetKind;
      return queries.addIntegrationMapping(selectedId!, {
        targetKind, typeCode: targetKind === 'create_document' ? mapping.typeCode : null,
        siteId: targetKind === 'create_document' ? (detailData?.siteId ?? mapping.siteId) : null,
        createdByUserId: targetKind === 'create_document' ? (personal ? profileId ?? null : mapping.userId) : null,
        statusCode: targetKind === 'change_status' ? mapping.statusCode : null,
        idempotencyField: mapping.idempotencyField.trim() || 'id',
        requiredFields: mapping.required.split(',').map((f) => f.trim()).filter(Boolean),
        fieldMap: Object.fromEntries(mapping.fieldMap.split('\n').map((line) => line.split('=')).filter((parts) => parts.length === 2 && Boolean(parts[0]?.trim()) && Boolean(parts[1]?.trim())).map((parts) => [parts[0]!.trim(), parts[1]!.trim()])),
      });
    },
    onSuccess: async () => { setMapping({ targetKind: 'create_document', typeCode: '', siteId: '', userId: '', statusCode: '', idempotencyField: 'id', required: '', fieldMap: '' }); toast('success', t('settings.saved')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const removeMapping = useMutation({
    mutationFn: (mappingId: string) => queries.removeIntegrationMapping(selectedId!, mappingId),
    onSuccess: async () => { toast('success', t('integrations.mappingRemoved')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const replay = useMutation({
    mutationFn: (id: string) => queries.replayIntegrationCall(id),
    onSuccess: async () => { toast('success', t('integrations.replayed')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  return { addMapping, removeMapping, replay };
}

export function useIntegrationShareActions(
  selectedId: string | null,
  shareForm: { subjectKind: 'user' | 'role' | 'site'; userId: string; role: string; siteId: string },
  setShareForm: (next: typeof shareForm) => void,
  refresh: () => Promise<void>,
) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const share = useMutation({
    mutationFn: () => queries.shareIntegration(selectedId!, {
      subjectKind: shareForm.subjectKind,
      ...(shareForm.subjectKind === 'user' ? { userId: shareForm.userId } : {}),
      ...(shareForm.subjectKind === 'role' ? { role: shareForm.role } : {}),
      ...(shareForm.subjectKind === 'site' ? { siteId: shareForm.siteId } : {}),
    }),
    onSuccess: async () => { setShareForm({ subjectKind: 'user', userId: '', role: '', siteId: '' }); toast('success', t('settings.saved')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const revokeShare = useMutation({
    mutationFn: (shareId: string) => queries.revokeIntegrationShare(selectedId!, shareId),
    onSuccess: async () => { toast('success', t('integrations.shareRevoked')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  return { share, revokeShare };
}
