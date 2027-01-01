/**
 * A refused board save says where the fault is. The server names the payload path
 * (`nodes.3.label`), which on a canvas of eighty boxes tells a person nothing; the index is the
 * node's position in the list this app just sent, so it maps straight back to that stage's own
 * field. Anything that is not a node value (a connector, or the node list itself) stays on the
 * board so nothing is dropped on the floor.
 */

/** The path the server uses for a refused node value: nodes.<index>[.<property>]. */
const NODE_PATH = /^nodes\.(\d+)(?:\.(.+))?$/;

export interface BoardRefusal {
  /** The sentences for the node at the payload index the server named, keyed by that index. */
  nodes: { [index: string]: { [property: string]: string } };
  /** The sentences that belong to the board itself, keyed by their path. */
  board: { [path: string]: string };
}

export function boardRefusal(sentences: { [path: string]: string }): BoardRefusal {
  const nodes: { [index: string]: { [property: string]: string } } = {};
  const board: { [path: string]: string } = {};
  for (const [path, sentence] of Object.entries(sentences)) {
    // The refusal's cause is not a field: it explains why, and the handler already carries it.
    if (path === 'reason' || path === '_') continue;
    const match = NODE_PATH.exec(path);
    if (!match) { board[path] = sentence; continue; }
    const index = match[1] as string;
    const property = match[2] ?? '_';
    const forNode = nodes[index] ?? (nodes[index] = {});
    forNode[property] = sentence;
  }
  return { nodes, board };
}

/** The board's own names for the few node properties a refusal can name. */
const PROPERTY_KEYS: { [property: string]: string } = {
  label: 'canvas.label',
  kind: 'canvas.kind',
  ownerKind: 'canvas.ownerKind',
  ownerRole: 'canvas.ownerRole',
  ownerUserId: 'canvas.ownerPerson',
  condition: 'canvas.condition',
  stepNo: 'canvas.stageNo',
};

/** A refused node property in the reader's words; a property with no name of its own keeps its path. */
export function propertyName(t: (key: string) => string, property: string): string {
  const key = PROPERTY_KEYS[property];
  return key ? t(key) : property;
}

/** The refused properties of this node that its own inputs do not already show. */
export function refusedElsewhere(refusal: { [property: string]: string } | undefined, handled: string): [string, string][] {
  return Object.entries(refusal ?? {}).filter(([property]) => property !== handled);
}
