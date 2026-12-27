import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { ALL_SITES, useAuth } from '../../shared/auth/AuthContext';
import { queries } from '../../shared/api/queries';
import { useDebouncedCallback } from '../../shared/hooks/useDebouncedCallback';
export function useArchivePage() {
  const { profile, can, activeSite } = useAuth();
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [ui, setUi] = useState<{ addOpen: boolean; ruleOpen: boolean; openId: string | null }>({
    addOpen: false, ruleOpen: false, openId: params.get('open'),
  });
  const patch = (part: Partial<typeof ui>) => setUi((prev) => ({ ...prev, ...part }));
  const { addOpen, ruleOpen, openId } = ui;
  const setAddOpen = (addOpen: boolean) => patch({ addOpen });
  const setRuleOpen = (ruleOpen: boolean) => patch({ ruleOpen });
  const setOpenId = (openId: string | null) => patch({ openId });
  const siteFilter = params.get('site_id') ?? (activeSite !== ALL_SITES ? activeSite : '');
  const apiParams = new URLSearchParams(params);
  apiParams.delete('tab');
  apiParams.delete('open');
  if (siteFilter) apiParams.set('site_id', siteFilter);
  else apiParams.delete('site_id');
  const query = useQuery({
    queryKey: ['archive', apiParams.toString()],
    queryFn: () => queries.archiveItems(apiParams),
  });
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('page');
    setParams(next);
  };
  const debouncedUpdate = useDebouncedCallback(update, 300);
  const tab = params.get('tab') === 'navision' ? 'navision' : 'local';
  const setTab = (next: 'local' | 'navision') => {
    const nextParams = new URLSearchParams(params);
    if (next === 'navision') nextParams.set('tab', 'navision');
    else nextParams.delete('tab');
    setParams(nextParams);
  };
  return {
    profile, can, activeSite, params, setParams, queryClient,
    addOpen, setAddOpen, ruleOpen, setRuleOpen, openId, setOpenId,
    siteFilter, query, update, debouncedUpdate, tab, setTab,
  };
}
