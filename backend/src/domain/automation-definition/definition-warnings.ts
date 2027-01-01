import type { AutomationDefinition, DefinitionIssue } from './definition-schema.js';
import { readsRunPaper } from '../automation-condition.js';
import type { Condition } from './definition-schema.js';

/** What refuses a save or a publish. A warning is shown and the board is stored. */
export function errorsOnly(issues: readonly DefinitionIssue[]): DefinitionIssue[] {
  return issues.filter((issue) => issue.severity !== 'warning');
}

/**
 * A webhook payload carries whatever the sender puts in it. A board that waits on, or acts on, the paper
 * the run is about only works when that payload names the paper, so the board says which field must carry
 * it. The board is legitimate - the payload is the contract - so this warns and does not refuse.
 */
export function warningsOf(definition: AutomationDefinition): DefinitionIssue[] {
  const trigger = definition.nodes.find((node) => node.kind === 'trigger');
  if ((trigger?.config as { type?: string } | undefined)?.type !== 'webhook') return [];
  const out: DefinitionIssue[] = [];
  for (const node of definition.nodes) {
    const config = node.config as { target?: unknown; condition?: Condition };
    const target = config.target;
    const namesPaper =
      (typeof target === 'string' && (target === 'run_paper' || target === 'trigger_paper')) ||
      (typeof target === 'object' && target !== null && (target as { ref?: string }).ref === 'run_paper') ||
      (node.kind === 'wait' && readsRunPaper(config.condition ?? null));
    if (namesPaper) out.push({ code: 'webhook_paper_required', nodeId: node.id, detail: 'documentId or documentNumber', severity: 'warning' });
  }
  return out;
}
