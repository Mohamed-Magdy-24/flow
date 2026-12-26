import type { Board } from './CanvasBoard';

export const node = (id: string, kind: string, label: string, posX: number, posY: number, ownerRole: string | null = null): Board['nodes'][number] => ({
  id,
  kind,
  label,
  icon: kind,
  posX,
  posY,
  ownerKind: ownerRole ? 'role' : 'none',
  ownerUserId: null,
  ownerRole,
  stepNo: null,
  config: {},
  condition: null,
});

export const board = (): Board => ({
  nodes: [node('a', 'trigger', 'Submitted', 40, 40), node('b', 'approval', 'Department manager', 320, 40, 'dept_manager')],
  edges: [{ from: 'a', to: 'b' }],
});

export const labels = {
  kindLabel: (kind: string) => kind,
  ownerLabel: (item: Board['nodes'][number]) => item.ownerRole,
};

export const decisionBoard = (): Board => ({
  nodes: [
    { ...node('sup', 'approval', 'Supervisor', 40, 40, 'accounts_supervisor'), condition: { field: 'amount', op: 'gt', value: '5000' } },
    node('cfo', 'approval', 'CFO', 420, 40, 'cfo'),
    node('am', 'approval', 'Accounts Manager', 420, 220, 'accounts_manager'),
  ],
  edges: [],
});
