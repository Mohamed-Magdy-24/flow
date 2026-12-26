import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Circle, GitBranch, Maximize2, Minimize2, Minus, Play, Plus, Scan, Undo2, UserCheck, Zap } from 'lucide-react';
import type { CycleGraphNode, DocumentDetail } from '../../../shared/api/types';
import { iso } from '../../../shared/bidi';
import { graphForDocument } from '.././cycleGraphState';
import '.././LiveCycleGraph.css';

export const KIND_ICON: Record<string, typeof Circle> = {
  trigger: Play,
  approval: UserCheck,
  action: Zap,
};
