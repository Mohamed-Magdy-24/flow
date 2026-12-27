/** Canvas board model: nodes, edges and the board component contract. */
import { type ReactNode } from 'react';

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

export interface Board {
  nodes: BoardNode[];
  edges: BoardEdge[];
}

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
  sideKinds?: { [kind: string]: readonly string[] };
}
