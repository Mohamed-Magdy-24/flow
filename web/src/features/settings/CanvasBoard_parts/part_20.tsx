import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Circle, GitBranch, ListTree, Maximize2, Minimize2, Paperclip, Play, Plus, Route, Trash2, UserCheck, Workflow, Zap } from 'lucide-react';
import { Button, IconButton } from '../../../design-system/components';
import { conditionFields, simulate, type SimResult } from '.././canvasSimulation';
import '.././CanvasBoard.css';
import { BoardNode } from './part_0';
import { Board } from './part_2';
import { newId } from './part_18';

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
