import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Circle, GitBranch, ListTree, Maximize2, Minimize2, Paperclip, Play, Plus, Route, Trash2, UserCheck, Workflow, Zap } from 'lucide-react';
import { Button, IconButton } from '../../../design-system/components';
import { conditionFields, simulate, type SimResult } from '.././canvasSimulation';
import '.././CanvasBoard.css';
import { BoardNode } from './part_0';
import { BoardEdge } from './part_1';

export interface Board {
  nodes: BoardNode[];
  edges: BoardEdge[];
}
