import type { PayloadDto } from '../../../shared/payload';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../../design-system/components';
import { queries } from '../../../shared/api/queries';
import type { IntegrationDetail } from '../../../shared/api/types';
import { useAuth } from '../../../shared/auth/AuthContext';
import { useApiError, useFieldErrors } from '../../../shared/hooks/useApiError';
import '.././IntegrationsPage.css';
import { useIntegrationConnectionActions, useIntegrationMappingActions, useIntegrationShareActions } from './useIntegrationActions';

interface IntegrationsView {
  selectedId: string | null; filter: { direction: string; state: string };
  form: { code: string; nameEn: string; nameAr: string; siteId: string };
  endpoint: { url: string; method: string; bodyTemplate: string; timeoutMs: string; secret: string; cycleNodeId: string };
  issuedToken: string | null; testResult: string | null;
  shareForm: { subjectKind: 'user' | 'role' | 'site'; userId: string; role: string; siteId: string };
  mapping: { targetKind: 'create_document' | 'change_status'; typeCode: string; siteId: string; userId: string; statusCode: string; idempotencyField: string; required: string; fieldMap: string };
  openCall: PayloadDto | null; confirmRevoke: boolean;
}
const INITIAL_INTEGRATIONS: IntegrationsView = {
  selectedId: null, filter: { direction: '', state: '' },
  form: { code: '', nameEn: '', nameAr: '', siteId: '' },
  endpoint: { url: '', method: 'POST', bodyTemplate: '', timeoutMs: '10000', secret: '', cycleNodeId: '' },
  issuedToken: null, testResult: null,
  shareForm: { subjectKind: 'user', userId: '', role: '', siteId: '' },
  mapping: { targetKind: 'create_document', typeCode: '', siteId: '', userId: '', statusCode: '', idempotencyField: 'id', required: '', fieldMap: '' },
  openCall: null, confirmRevoke: false,
};

export function useIntegrationsPageController() {
  const { t, i18n } = useTranslation();
  const { can, profile } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const fieldErrors = useFieldErrors();
  const queryClient = useQueryClient();
  const ar = i18n.language === 'ar';
  const isAdmin = can('admin.integrations');
  const canConnect = isAdmin || can('integrations.ownAccount');
  const name = (c: { nameEn: string; nameAr: string }) => (ar ? c.nameAr : c.nameEn);
  const connections = useQuery({ queryKey: ['integrations'], queryFn: queries.integrations });
  const users = useQuery({ queryKey: ['users'], queryFn: queries.users, enabled: isAdmin });
  const sites = useQuery({ queryKey: ['sites'], queryFn: queries.sites, enabled: canConnect });
  const cycles = useQuery({ queryKey: ['cycles'], queryFn: queries.adminCycles, enabled: isAdmin });
  const adminTypes = useQuery({ queryKey: ['admin-doc-types'], queryFn: queries.adminDocTypes, enabled: canConnect && can('manageDocuments') });
  const myTypes = useQuery({ queryKey: ['types'], queryFn: queries.types, enabled: canConnect && !can('manageDocuments') });
  const mappingTypes = adminTypes.data?.items ?? myTypes.data?.items ?? [];
  const { state, setter } = useViewModelState(INITIAL_INTEGRATIONS);
  const { selectedId, filter, form, endpoint, issuedToken, testResult, shareForm, mapping, openCall, confirmRevoke } = state;
  const setSelectedId = setter('selectedId'); const setFilter = setter('filter'); const setForm = setter('form');
  const setEndpoint = setter('endpoint'); const setIssuedToken = setter('issuedToken'); const setTestResult = setter('testResult');
  const setShareForm = setter('shareForm'); const setMapping = setter('mapping');
  const setOpenCall = setter('openCall'); const setConfirmRevoke = setter('confirmRevoke');
  const detail = useQuery({ queryKey: ['integration', selectedId], queryFn: () => queries.integration(selectedId!), enabled: Boolean(selectedId) });
  const log = useQuery({ queryKey: ['integration-calls', filter.direction, filter.state], queryFn: () => queries.integrationCalls({ direction: filter.direction || undefined, state: filter.state || undefined }) });
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['integrations'] });
    await queryClient.invalidateQueries({ queryKey: ['integration'] });
    await queryClient.invalidateQueries({ queryKey: ['integration-calls'] });
    await queryClient.invalidateQueries({ queryKey: ['me'] });
  };
  const create = useMutation({
    mutationFn: () => queries.createIntegration({ code: form.code.trim().toUpperCase(), nameEn: form.nameEn, nameAr: form.nameAr, siteId: form.siteId || null, enabled: true }),
    onSuccess: async (r) => { setForm({ code: '', nameEn: '', nameAr: '', siteId: '' }); setSelectedId(r.id); toast('success', t('settings.saved')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const connectionActions = useIntegrationConnectionActions(selectedId, endpoint, setEndpoint, setIssuedToken, setTestResult, setConfirmRevoke, setSelectedId, refresh);
  const detailData = detail.data as IntegrationDetail | undefined;
  const mappingActions = useIntegrationMappingActions(selectedId, detailData, isAdmin, profile?.id, mapping, setMapping, refresh);
  const shareActions = useIntegrationShareActions(selectedId, shareForm, setShareForm, refresh);
  return { t, ar, isAdmin, canConnect, name, connections, users, sites, cycles, mappingTypes, selectedId, setSelectedId, detail, filter, setFilter, log, form, setForm, endpoint, setEndpoint, issuedToken, setIssuedToken, testResult, setTestResult, shareForm, setShareForm, mapping, setMapping, openCall, setOpenCall, confirmRevoke, setConfirmRevoke, create, createFields: fieldErrors(create.error), connectionActions, detailData, mappingActions, shareActions, profile };
}
