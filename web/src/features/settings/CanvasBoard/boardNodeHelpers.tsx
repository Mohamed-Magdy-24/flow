/** Node kind icons, id minting and the empty-node factory. */
import { BoardNode } from './boardTypes';
import { Circle, Eye, FileText, GitBranch, ListTree, Paperclip, PenLine, Play, UserCheck, Workflow, Zap } from 'lucide-react';
import { type ReactNode } from 'react';

export const KIND_ICON: { [kind: string]: ReactNode } = {
  trigger: <Play size={16} />,
  approval: <UserCheck size={16} />,
  // The two cards that replaced the approval card: one is signed, one is only looked at.
  sign: <PenLine size={16} />,
  review: <Eye size={16} />,
  action: <Zap size={16} />,
  field_group: <ListTree size={16} />,
  attachment: <Paperclip size={16} />,
  cycle_link: <GitBranch size={16} />,
  subflow: <Workflow size={16} />,
  // A card that names the paper raised at this point.
  paper: <FileText size={16} />,
};

export const kindIcon = (kind: string): ReactNode => KIND_ICON[kind] ?? <Circle size={16} />;

let temp = 0;

export const newId = (): string => `new-${Date.now().toString(36)}-${(temp += 1)}`;

export const emptyNode = (kind: string, label: string, posX: number, posY: number): BoardNode => ({
  id: newId(),
  kind,
  label,
  icon: kind,
  posX,
  posY,
  ownerKind: 'none',
  ownerUserId: null,
  ownerRole: null,
  stepNo: null,
  config: {},
  condition: null,
});

export const initials = (value: string): string =>
  value
    .split(/[_\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');
