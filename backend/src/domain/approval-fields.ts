import { z } from 'zod';

export const DEFAULT_APPROVAL_FIELDS = ['amount', 'currency', 'summary'] as const;
export const approvalFieldsSchema = z.array(z.string().trim().min(1).max(40)).max(33)
  .refine((keys) => new Set(keys).size === keys.length, 'duplicate');

export function invalidApprovalField(keys: readonly string[], fields: readonly { key: string; reference?: boolean }[]): string | undefined {
  const allowed = new Set<string>(DEFAULT_APPROVAL_FIELDS);
  for (const field of fields) if (!field.reference) allowed.add(field.key);
  return keys.find((key) => !allowed.has(key));
}
