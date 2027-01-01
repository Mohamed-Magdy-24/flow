import type { Principal } from '../../domain/authorization.js';
import type { AutomationDefinition } from '../../domain/automation-definition.js';
import type { AutomationService } from './automation-service.js';

/**
 * Every webhook address a definition names is registered as a pending
 * destination when the board is saved/published, so the approver sees it
 * before any run can call it. A templated or unparseable address is left to
 * the call-time gate, which registers the rendered URL pending and refuses.
 */
export async function registerWebhookDestinations(
  service: AutomationService,
  p: Principal,
  definition: AutomationDefinition,
): Promise<void> {
  for (const node of definition.nodes) {
    const config = node.config as { action?: string; url?: string };
    if (node.kind !== 'action' || config.action !== 'webhook' || !config.url) continue;
    try {
      await service.destinations.ensurePending(config.url, 'automation_webhook', p.id);
    } catch {
      // Not a registrable address (metadata/malformed): the call-time gate refuses it.
    }
  }
}
