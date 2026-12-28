import type { PayloadDto } from '../../../shared/payload';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { IconButton } from '../../../design-system/components';
import { PersonMentionPicker, type MentionPerson } from '../PersonMentionPicker';
import type { StagePermissions } from '../../../shared/api/types';

const EMPTY: StagePermissions = { viewRoleCodes: [], editRoleCodes: [], viewUserIds: [], editUserIds: [] };

export function stagePermissionsOf(node: PayloadDto): StagePermissions {
  const raw = (node.config?.stagePermissions ?? {}) as Partial<StagePermissions>;
  return {
    viewRoleCodes: Array.isArray(raw.viewRoleCodes) ? raw.viewRoleCodes : [],
    editRoleCodes: Array.isArray(raw.editRoleCodes) ? raw.editRoleCodes : [],
    viewUserIds: Array.isArray(raw.viewUserIds) ? raw.viewUserIds : [],
    editUserIds: Array.isArray(raw.editUserIds) ? raw.editUserIds : [],
  };
}

/**
 * Stage permission matrix (#41) in the cycle editor: beyond the holder, the
 * roles and people who may view this stage's papers, and who may edit their
 * content while they stand here. Saved on the node, derived onto the runtime
 * step; editing never approves.
 */
export function StagePermissionsFields({ node, people, roles, roleName, nodeUpdate }: PayloadDto) {
  const { t } = useTranslation();
  const matrix = stagePermissionsOf(node);
  const update = (patch: Partial<StagePermissions>) =>
    nodeUpdate(node.id, { config: { ...node.config, stagePermissions: { ...EMPTY, ...matrix, ...patch } } });
  const toggleRole = (key: 'viewRoleCodes' | 'editRoleCodes', role: string, on: boolean) =>
    update({ [key]: on ? [...matrix[key], role] : matrix[key].filter((code: string) => code !== role) });
  const nameOf = (id: string) => (people as MentionPerson[]).find((person) => person.id === id)?.fullName ?? id;

  const roleGrid = (key: 'viewRoleCodes' | 'editRoleCodes', label: string) => (
    <div className="cycles__matrixGroup">
      <p className="cycles__spawnsHead">{label}</p>
      <div className="cycles__matrixRoles">
        {(roles as string[]).map((role) => (
          <label key={role} className="cycles__check">
            <input
              type="checkbox"
              checked={matrix[key].includes(role)}
              onChange={(event) => toggleRole(key, role, event.target.checked)}
            />
            {roleName(role)}
          </label>
        ))}
      </div>
    </div>
  );

  const peopleList = (key: 'viewUserIds' | 'editUserIds', label: string) => (
    <div className="cycles__matrixGroup">
      <PersonMentionPicker
        label={label}
        people={people}
        value={null}
        onSelect={(person) => {
          if (person && !matrix[key].includes(person.id)) update({ [key]: [...matrix[key], person.id] });
        }}
      />
      {matrix[key].length === 0 && <p className="cboard__hint">{t('canvas.stagePermissionsNone')}</p>}
      {matrix[key].map((id: string) => (
        <span key={id} className="cycles__matrixPerson">
          {nameOf(id)}
          <IconButton
            label={t('canvas.delete')}
            onClick={() => update({ [key]: matrix[key].filter((personId: string) => personId !== id) })}
          >
            <X size={12} />
          </IconButton>
        </span>
      ))}
    </div>
  );

  return (
    <div className="cycles__matrix">
      <p className="cycles__spawnsHead">{t('canvas.stagePermissions')}</p>
      <p className="cboard__hint">{t('canvas.stagePermissionsHint')}</p>
      {roleGrid('viewRoleCodes', t('canvas.stageViewRoles'))}
      {roleGrid('editRoleCodes', t('canvas.stageEditRoles'))}
      {peopleList('viewUserIds', t('canvas.stageViewPeople'))}
      {peopleList('editUserIds', t('canvas.stageEditPeople'))}
    </div>
  );
}
