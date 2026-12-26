import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Circle, GitBranch, ListTree, Maximize2, Minimize2, Paperclip, Play, Plus, Route, Trash2, UserCheck, Workflow, Zap } from 'lucide-react';
import { Button, IconButton } from '../../../design-system/components';
import { conditionFields, simulate, type SimResult } from '.././canvasSimulation';
import '.././CanvasBoard.css';

export const KIND_ICON: Record<string, ReactNode> = {
  trigger: <Play size={16} />,
  approval: <UserCheck size={16} />,
  action: <Zap size={16} />,
  field_group: <ListTree size={16} />,
  attachment: <Paperclip size={16} />,
  cycle_link: <GitBranch size={16} />,
  subflow: <Workflow size={16} />,
};
