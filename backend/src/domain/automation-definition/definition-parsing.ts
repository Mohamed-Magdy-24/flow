import { z } from 'zod';
import { type AutomationReason } from '../automation-policy.js';
import { definitionSchema, triggerConfigSchema, conditionSchema } from './definition-schema.js';
import type { AutomationDefinition, DefinitionIssue } from './definition-schema.js';
import { outgoing, issuesOf, actionConfigSchema, waitConfigSchema, loopConfigSchema, approveConfigSchema } from './action-and-trigger-config.js';

export function parseDefinition(raw: unknown): { definition: AutomationDefinition | null; issues: DefinitionIssue[] } {
  const shape = definitionSchema.safeParse(raw);
  if (!shape.success) {
    return {
      definition: null,
      issues: shape.error.issues.map((i) => ({ code: 'definition_invalid' as AutomationReason, detail: i.path.join('.') || i.message })),
    };
  }
  const definition = shape.data as AutomationDefinition;
  const issues: DefinitionIssue[] = [];
  const ids = new Set<string>();
  for (const node of definition.nodes) {
    if (ids.has(node.id)) issues.push({ code: 'definition_invalid', nodeId: node.id, detail: 'duplicate_id' });
    ids.add(node.id);
  }
  const triggers = definition.nodes.filter((n) => n.kind === 'trigger');
  if (triggers.length === 0) issues.push({ code: 'trigger_missing' });
  if (triggers.length > 1) for (const t of triggers.slice(1)) issues.push({ code: 'trigger_duplicate', nodeId: t.id });

  for (const edge of definition.edges) {
    if (!ids.has(edge.from) || !ids.has(edge.to)) issues.push({ code: 'edge_invalid', detail: `${edge.from}->${edge.to}` });
    if (edge.from === edge.to) issues.push({ code: 'edge_invalid', detail: 'self' });
  }

  // Which cards the trigger can reach. A card nothing leads to is one mistake, so it is reported
  // once, below, rather than also as the missing connector it does not have.
  const trigger0 = triggers[0];
  const reached = new Set<string>(trigger0 ? [trigger0.id] : []);
  if (trigger0) {
    const queue = [trigger0.id];
    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const edge of outgoing(definition, current)) {
        if (!reached.has(edge.to)) {
          reached.add(edge.to);
          queue.push(edge.to);
        }
      }
    }
  }

  for (const node of definition.nodes) {
    const out = outgoing(definition, node.id);
    const reachable = reached.has(node.id);
    switch (node.kind) {
      case 'trigger':
        issues.push(...issuesOf(triggerConfigSchema, node.config, node.id, 'trigger_unknown'));
        if (reachable && out.filter((e) => e.when === null).length !== 1) issues.push({ code: 'edge_invalid', nodeId: node.id, detail: 'trigger_out' });
        break;
      case 'condition':
        issues.push(...issuesOf(z.object({ condition: conditionSchema }).strict(), node.config, node.id, 'definition_invalid'));
        if (out.filter((e) => e.when === 'true').length !== 1 || out.filter((e) => e.when === 'false').length !== 1) {
          issues.push({ code: 'branch_incomplete', nodeId: node.id });
        }
        break;
      case 'action':
        issues.push(...issuesOf(z.object({ config: actionConfigSchema }).strict(), { config: node.config }, node.id, 'action_unknown'));
        if (reachable && out.filter((e) => e.when === null).length !== 1) issues.push({ code: 'edge_invalid', nodeId: node.id, detail: 'action_out' });
        break;
      case 'wait':
        issues.push(...issuesOf(waitConfigSchema, node.config, node.id, 'definition_invalid'));
        if (reachable && out.filter((e) => e.when === null).length !== 1) issues.push({ code: 'edge_invalid', nodeId: node.id, detail: 'wait_out' });
        break;
      case 'loop':
        issues.push(...issuesOf(loopConfigSchema, node.config, node.id, 'loop_unbounded'));
        if (out.filter((e) => e.when === 'body').length !== 1 || out.filter((e) => e.when === 'done').length !== 1) {
          issues.push({ code: 'loop_unbounded', nodeId: node.id, detail: 'body_done' });
        }
        break;
      case 'approve':
        issues.push(...issuesOf(approveConfigSchema, node.config, node.id, 'definition_invalid'));
        if (reachable && out.filter((e) => e.when === null).length !== 1) issues.push({ code: 'edge_invalid', nodeId: node.id, detail: 'approve_out' });
        break;
      case 'end':
        if (out.length > 0) issues.push({ code: 'edge_invalid', nodeId: node.id, detail: 'end_out' });
        break;
      default:
        issues.push({ code: 'node_unknown', nodeId: node.id });
    }
  }

  // What the trigger can never supply, refused here rather than at three in the morning: a board that
  // names a factory, a creator or a paper the event cannot carry always fails on its first run, and
  // nothing outside the definition can make it work. A webhook and a schedule carry no actor and no
  // paper; a deadline carries the paper but no actor.
  const triggerType = trigger0 ? ((trigger0.config ?? {}) as { type?: string }).type : undefined;
  const carriesActor = triggerType !== 'webhook' && triggerType !== 'schedule' && triggerType !== 'deadline_passed';
  const carriesPaper = triggerType !== 'webhook' && triggerType !== 'schedule';
  for (const node of definition.nodes) {
    if (node.kind !== 'action') continue;
    const config = (node.config ?? {}) as {[key: string]: unknown};
    if (config.action === 'create_paper') {
      if (config.siteFrom === 'fixed' && !config.siteId) issues.push({ code: 'definition_invalid', nodeId: node.id, detail: 'site' });
      if (config.creatorFrom === 'fixed' && !config.creatorId) issues.push({ code: 'definition_invalid', nodeId: node.id, detail: 'creator' });
      if (config.creatorFrom === 'trigger_actor' && !carriesActor) issues.push({ code: 'account_unknown', nodeId: node.id, detail: 'trigger_actor' });
      if (config.siteFrom === 'trigger' && !carriesPaper) issues.push({ code: 'definition_invalid', nodeId: node.id, detail: 'trigger_paper' });
    }
    const usesTriggerPaper =
      (config.action === 'set_field' || config.action === 'assign_stage' || config.action === 'decide') && config.target === 'trigger_paper';
    if (usesTriggerPaper && !carriesPaper) issues.push({ code: 'paper_not_found', nodeId: node.id, detail: 'trigger' });
  }

  // Every node has to be reachable from the trigger, or it is a card that does nothing.
  if (trigger0) for (const node of definition.nodes) if (!reached.has(node.id)) issues.push({ code: 'node_unreachable', nodeId: node.id });

  issues.push(...loopShapeIssues(definition));
  // The definition comes back whenever it has a shape at all, with the issues alongside it. A draft
  // is a board somebody is still building: an unfinished card is a reason to refuse it at publish,
  // never a reason to throw the person's work away when they save. null means the shape itself could
  // not be read, so there is nothing to keep.
  return { definition, issues };
}

export function loopShapeIssues(definition: AutomationDefinition): DefinitionIssue[] {
  const issues: DefinitionIssue[] = [];
  const loops = definition.nodes.filter((n) => n.kind === 'loop');
  const loopIds = new Set(loops.map((l) => l.id));
  const inAnyBody = new Set<string>();

  for (const loop of loops) {
    const entry = definition.edges.find((e) => e.from === loop.id && e.when === 'body');
    if (!entry) continue;
    const body = new Set<string>();
    const queue = [entry.to];
    while (queue.length > 0) {
      const current = queue.shift()!;
      if (current === loop.id || body.has(current)) continue;
      body.add(current);
      for (const edge of definition.edges.filter((e) => e.from === current)) {
        if (edge.to !== loop.id) queue.push(edge.to);
      }
    }
    for (const id of body) {
      inAnyBody.add(id);
      if (loopIds.has(id)) issues.push({ code: 'loop_nested', nodeId: id });
    }
    // Every path through the body has to come back to the loop card, or the count is not the bound.
    const terminals = [...body].filter((id) => definition.edges.filter((e) => e.from === id).length === 0);
    for (const id of terminals) issues.push({ code: 'loop_unbounded', nodeId: id, detail: 'no_return' });
  }

  // A cycle anywhere else would run forever.
  const visiting = new Set<string>();
  const done = new Set<string>();
  const walk = (id: string): boolean => {
    if (visiting.has(id)) return true;
    if (done.has(id)) return false;
    visiting.add(id);
    for (const edge of definition.edges.filter((e) => e.from === id)) {
      if (loopIds.has(edge.to)) continue;
      if (walk(edge.to)) return true;
    }
    visiting.delete(id);
    done.add(id);
    return false;
  };
  for (const node of definition.nodes) {
    if (loopIds.has(node.id) || inAnyBody.has(node.id)) continue;
    if (walk(node.id)) {
      issues.push({ code: 'edge_invalid', nodeId: node.id, detail: 'cycle' });
      break;
    }
  }
  return issues;
}
