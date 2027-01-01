import { useTranslation } from 'react-i18next';
import type { PayloadDto } from '../../../shared/payload';
import { StagePermissionsFields } from './StagePermissionsFields';

/**
 * The roles belong to the paper, not to the approval card. The paper card owns the four stage lists
 * when the board's stages carry none of their own or exactly the paper's; a board whose stages carry
 * different lists keeps them per stage, and the card says so in plain words instead of one list
 * pretending to cover the others - a merged list would hand people access no stage gave them.
 */
const listsOf = (node: PayloadDto): string | null => {
  const raw = node.config?.stagePermissions as { viewRoleCodes?: string[]; editRoleCodes?: string[]; viewUserIds?: string[]; editUserIds?: string[] } | undefined;
  if (!raw) return null;
  const lists = [raw.viewRoleCodes ?? [], raw.editRoleCodes ?? [], raw.viewUserIds ?? [], raw.editUserIds ?? []].map((list) => [...list].sort());
  return lists.some((list) => list.length > 0) ? JSON.stringify(lists) : null;
};

export function stagesAgree(board: PayloadDto, paper: PayloadDto): boolean {
  const paperLists = listsOf(paper);
  const stageLists = (board.nodes as PayloadDto[])
    .filter((node) => node.kind === 'approval' || node.kind === 'sign' || node.kind === 'review')
    .map(listsOf)
    .filter((lists): lists is string => lists !== null);
  if (stageLists.length === 0) return true;
  return paperLists !== null && stageLists.every((lists) => lists === paperLists);
}

export function CyclesPaperRoles({ node, board, people, roles, roleName, nodeUpdate }: PayloadDto) {
  const { t } = useTranslation();
  if (!stagesAgree(board, node)) {
    return <p className="cboard__hint" role="status">{t('canvas.paperRolesMixed')}</p>;
  }
  return (
    <>
      <p className="cboard__hint">{t('canvas.paperRolesOwn')}</p>
      <StagePermissionsFields node={node} people={people} roles={roles} roleName={roleName} nodeUpdate={nodeUpdate} />
    </>
  );
}
