import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Circle, GitBranch, ListTree, Maximize2, Minimize2, Paperclip, Play, Plus, Route, Trash2, UserCheck, Workflow, Zap } from 'lucide-react';
import { Button, IconButton } from '../../../design-system/components';
import { conditionFields, simulate, type SimResult } from '.././canvasSimulation';
import '.././CanvasBoard.css';
import { Board } from './part_2';

export interface BoardNode {
  id: string;
  kind: string;
  label: string;
  icon: string;
  posX: number;
  posY: number;
  ownerKind: 'account' | 'role' | 'none';
  ownerUserId: string | null;
  ownerName?: string | null;
  ownerRole: string | null;
  stepNo: number | null;
  config: {[key: string]: unknown};
  condition: {[key: string]: unknown} | null;
  /**
   * Who the rules say can hold this stage, when the server sent it. The board shows it and links to the
   * rule; it never edits it, and a node the client invents has none.
   */
  stageGrant?: { stepId: string; roleCode: string | null; personIds: string[]; personNames: string[] } | null;
}
