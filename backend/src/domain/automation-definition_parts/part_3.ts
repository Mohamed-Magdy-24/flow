import { triggerConfigSchema } from './part_0.js';
import type { AutomationDefinition, DefinitionNode } from './part_0.js';
import type { TriggerConfig } from './part_1.js';

export function triggerOf(definition: AutomationDefinition): { node: DefinitionNode; config: TriggerConfig } | null {
  const node = definition.nodes.find((n) => n.kind === 'trigger');
  if (!node) return null;
  const parsed = triggerConfigSchema.safeParse(node.config);
  if (!parsed.success) return null;
  return { node, config: parsed.data };
}
