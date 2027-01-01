import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Copy, Wand2 } from 'lucide-react';
import { Button, Card, Input, Select, useToast } from '../../../design-system/components';
import { queries } from '../../../shared/api/queries';
import { useApiError } from '../../../shared/hooks/useApiError';
import type { Board } from '../CanvasBoard';
import { availableCycleTemplates, type CycleTemplate } from './cycleTemplates';

/**
 * Autobuild (#2) and copy cycle (#7) for the cycles screen. Autobuild asks the server to
 * generate a canvas from the approver roles in order (plus an optional over-threshold extra
 * approver) and puts it on the board unsaved, so the manager reviews and edits before the
 * existing save. Copy duplicates the active cycle server-side and selects the copy.
 */
interface CyclesAutobuildView { picked: string[]; threshold: string; thresholdRole: string }

export function CyclesAutobuild({ roles, roleName, activeId, onBoard, onCopied }: {
  roles: string[];
  roleName: (role: string) => string;
  activeId: string;
  onBoard: (board: Board) => void;
  onCopied: (id: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const apiError = useApiError();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { state, setter } = useViewModelState<CyclesAutobuildView>(() => ({ picked: [], threshold: '', thresholdRole: '' }));
  const { picked, threshold, thresholdRole } = state;
  const setPicked = setter('picked'); const setThreshold = setter('threshold'); const setThresholdRole = setter('thresholdRole');
  const toggle = (role: string) =>
    setPicked((current) => (current.includes(role) ? current.filter((r) => r !== role) : [...current, role]));
  const build = useMutation({
    mutationFn: (input: { roles: string[]; threshold: string; thresholdRole: string }) =>
      queries.autobuildCycle({
        roles: input.roles,
        threshold: input.threshold.trim() ? Number(input.threshold) : null,
        thresholdRole: input.thresholdRole || null,
      }),
    onSuccess: (board) => { onBoard(board); toast('success', t('canvas.autobuildDone')); },
    onError: (error) => toast('error', apiError(error)),
  });
  const copy = useMutation({
    mutationFn: () => queries.copyCycle(activeId),
    onSuccess: async (made) => {
      await queryClient.invalidateQueries({ queryKey: ['cycles'] });
      onCopied(made.id);
      toast('success', t('canvas.copyDone'));
    },
    onError: (error) => toast('error', apiError(error)),
  });
  const templates = availableCycleTemplates(roles);
  const applyTemplate = (template: CycleTemplate) => {
    setPicked(template.roles);
    setThreshold(template.threshold);
    setThresholdRole(template.thresholdRole);
    build.mutate(template);
  };
  return (
    <Card className="cycles__autobuild">
      <p className="cycles__listLabel">{t('canvas.autobuild')}</p>
      {templates.length > 0 && (
        <div className="cycles__autobuildRow">
          {templates.map((template) => (
            <Button key={template.id} variant="secondary" size="sm" loading={build.isPending}
              onClick={() => applyTemplate(template)}>
              {i18n.language === 'ar' ? template.nameAr : template.nameEn}
            </Button>
          ))}
        </div>
      )}
      <p className="cycles__autobuildHint">{t('canvas.autobuildHint')}</p>
      <div className="cycles__autobuildRoles">
        {roles.map((role) => (
          <label key={role}>
            <input type="checkbox" checked={picked.includes(role)} onChange={() => toggle(role)} />
            {picked.includes(role) ? `${picked.indexOf(role) + 1}. ` : ''}{roleName(role)}
          </label>
        ))}
      </div>
      <div className="cycles__autobuildRow">
        <Input label={t('canvas.autobuildThreshold')} required type="number" min="0" value={threshold}
          onChange={(e) => setThreshold(e.target.value)} />
        <Select label={t('canvas.autobuildThresholdRole')} optional value={thresholdRole}
          onChange={(e) => setThresholdRole(e.target.value)}>
          <option value="">{t('canvas.noCycle')}</option>
          {roles.map((role) => <option key={role} value={role}>{roleName(role)}</option>)}
        </Select>
      </div>
      <div className="cycles__autobuildRow">
        <Button variant="primary" size="sm" disabled={picked.length === 0} loading={build.isPending}
          onClick={() => build.mutate({ roles: picked, threshold, thresholdRole })}>
          <Wand2 size={14} />{t('canvas.autobuildBuild')}
        </Button>
        <Button variant="secondary" size="sm" loading={copy.isPending} onClick={() => copy.mutate()}>
          <Copy size={14} />{t('canvas.copyCycle')}
        </Button>
      </div>
    </Card>
  );
}
