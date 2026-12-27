import { triggerConfigSchema } from './definition-schema.js';
import type { AutomationDefinition, DefinitionNode } from './definition-schema.js';
import type { TriggerConfig } from './action-and-trigger-config.js';

export function triggerOf(definition: AutomationDefinition): { node: DefinitionNode; config: TriggerConfig } | null {
  const node = definition.nodes.find((n) => n.kind === 'trigger');
  if (!node) return null;
  const parsed = triggerConfigSchema.safeParse(node.config);
  if (!parsed.success) return null;
  return { node, config: parsed.data };
}
