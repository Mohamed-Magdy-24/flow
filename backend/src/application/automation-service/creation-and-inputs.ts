import { z } from 'zod';
import { nameField } from '../../domain/field-rules.js';
import type { Principal } from '../../domain/authorization.js';
import { type AutomationReason } from '../../domain/automation-policy.js';
import { templatePaths, triggerOf } from '../../domain/automation-definition.js';
import type { VersionRow, WorkflowRow } from '../../infrastructure/repositories/automation-repository.js';
import { AutomationService } from './automation-service.js';

export const __AutomationService_create: AutomationService['create'] = async function(this: AutomationService, p: Principal, input: z.infer<typeof workflowInput>) {
    this.require(p);
    await this.requireAccounts(input.ownerUserId, input.actingUserId);
    const workflow = await this.repo.insertWorkflow(this.pool, {
      nameEn: input.nameEn,
      nameAr: input.nameAr,
      siteId: input.siteId ?? null,
      ownerUserId: input.ownerUserId,
      actingUserId: input.actingUserId,
      createdBy: p.id,
    });
    await this.audit.append(this.pool, { actorId: p.id, entity: 'automation_workflow', entityId: workflow.id, action: 'create', before: null, after: { nameEn: input.nameEn } });
    return { id: workflow.id };
  };

export const workflowInput = z
  .object({
    nameEn: nameField(),
    nameAr: nameField(),
    siteId: z.string().uuid().nullable().optional(),
    ownerUserId: z.string().uuid(),
    actingUserId: z.string().uuid(),
  })
  .strict();

export const definitionInput = z.object({ definition: z.unknown() }).strict();

export const tokenLabelInput = z.object({ label: z.string().trim().min(1).max(80) }).strict();

export interface WorkflowHealth {
  ok: boolean;
  issues: { code: AutomationReason; detail: string }[];
}

export function shape(workflow: WorkflowRow) {
  return {
    id: workflow.id,
    nameEn: workflow.nameEn,
    nameAr: workflow.nameAr,
    siteId: workflow.siteId,
    ownerUserId: workflow.ownerUserId,
    actingUserId: workflow.actingUserId,
    status: workflow.status,
    currentVersionId: workflow.currentVersionId,
    createdAt: workflow.createdAt,
    updatedAt: workflow.updatedAt,
  };
}

export function triggerSummary(version: VersionRow): { type: string; labelEn: string; labelAr: string } | null {
  const trigger = triggerOf(version.definition);
  if (!trigger) return null;
  return { type: trigger.config.type, labelEn: trigger.node.labelEn, labelAr: trigger.node.labelAr };
}

export function pathsOf(config: {[key: string]: unknown}): string[] {
  const out: string[] = [];
  const visit = (value: unknown): void => {
    if (typeof value === 'string') {
      out.push(...templatePaths(value));
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) visit(item);
      return;
    }
    if (value && typeof value === 'object') {
      for (const item of Object.values(value)) visit(item);
    }
  };
  visit(config);
  return out;
}
