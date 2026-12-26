import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Circle, GitBranch, ListTree, Maximize2, Minimize2, Paperclip, Play, Plus, Route, Trash2, UserCheck, Workflow, Zap } from 'lucide-react';
import { Button, IconButton } from '../../../design-system/components';
import { conditionFields, simulate, type SimResult } from '.././canvasSimulation';
import '.././CanvasBoard.css';
import { Board } from './part_2';

export interface BoardEdge {
  from: string;
  to: string;
  /**
   * Which side a link leaves its card by. A decision has two: the side taken when its condition holds
   * and the side taken otherwise. A loop has two of a different kind: the body it repeats and the exit
   * it takes afterwards. One property, because an edge leaves by one side; the board labels it from
   * the kind of the card it comes from.
   */
  branch?: string | null;
}
