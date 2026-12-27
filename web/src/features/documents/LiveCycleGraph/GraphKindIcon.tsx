import { Circle, Play, UserCheck, Zap } from 'lucide-react';

import '../LiveCycleGraph.css';

export type GraphNodeKind = 'trigger' | 'approval' | 'action';

/** Icon per known node kind; an unknown kind falls back to a plain circle. */
export const KIND_ICON: { [K in GraphNodeKind]: typeof Circle } = {
  trigger: Play,
  approval: UserCheck,
  action: Zap,
};

export function graphKindIcon(kind: string): typeof Circle {
  return kind === 'trigger' || kind === 'approval' || kind === 'action' ? KIND_ICON[kind] : Circle;
}
