import type { AccessRule, RuleBody } from '../../../shared/api/types';
import '../access-rules.css';

export function toDraft(r: AccessRule): RuleBody {
  return {
    subject: { ...r.subject },
    action: r.action,
    resource: { ...r.resource },
    effect: r.effect,
    hardDeny: r.hardDeny,
    priority: r.priority,
    note: r.note ?? '',
    // The input wants a local wall-clock value; the API takes an instant.
    expiresAt: r.expiresAt ? new Date(new Date(r.expiresAt).getTime() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : null,
  };
}
