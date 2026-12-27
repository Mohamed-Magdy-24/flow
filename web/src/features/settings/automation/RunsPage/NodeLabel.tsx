import type { AutomationDefinition } from '../../../../shared/api/types';
import '.././automation.css';

export function nodeLabel(definition: AutomationDefinition | null, nodeId: string, lang: string, fallback: string): string {
  const node = definition?.nodes.find((n) => n.id === nodeId);
  if (!node) return fallback;
  const label = lang === 'ar' ? node.labelAr || node.labelEn : node.labelEn || node.labelAr;
  return label || node.kind;
}
