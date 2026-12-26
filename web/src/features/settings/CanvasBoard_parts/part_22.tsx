import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Circle, GitBranch, ListTree, Maximize2, Minimize2, Paperclip, Play, Plus, Route, Trash2, UserCheck, Workflow, Zap } from 'lucide-react';
import { Button, IconButton } from '../../../design-system/components';
import { conditionFields, simulate, type SimResult } from '.././canvasSimulation';
import '.././CanvasBoard.css';
import { BoardNode } from './part_0';
import { Board } from './part_2';

export interface Props {
  board: Board;
  kinds: string[];
  onChange: (next: Board) => void;
  /** Draws the fields of the selected node; the board owns position, kind and label only. */
  inspector?: (node: BoardNode, update: (patch: Partial<BoardNode>) => void) => ReactNode;
  kindLabel: (kind: string) => string;
  /** The name shown on the card, which may be a translated key for a seeded node. */
  labelOf?: (node: BoardNode) => string;
  ownerLabel: (node: BoardNode) => string | null;
  /** Small chip under the label, such as the stage number. */
  nodeNote?: (node: BoardNode) => string | null;
  /** A refusal the page shows as it shows any other message. */
  onRefuse?: (message: string) => void;
  readOnly?: boolean;
  /**
   * The sides a link leaves a card by, per kind, in the order they are drawn. A cycle's decision has
   * two sides; an automation's condition has true and false, and its loop has a body and an exit. The
   * board is the same board either way.
   */
  sideKinds?: Record<string, readonly string[]>;
}
