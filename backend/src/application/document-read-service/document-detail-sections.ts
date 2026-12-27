import { hoursLeft, isOverdue } from '../../domain/deadline.js';
import { labelKeyOf, type FormSchema } from '../../domain/form-schema.js';
import { referenceFields } from '../../domain/reference-fields.js';
import type { DeadlineRow } from '../../infrastructure/repositories/deadline-repository.js';
import type { ReferenceValue } from '../reference-service.js';

/** The last paper.push call for a paper, as the detail view prints it. */
export function detailPushOf(row: Record<string, unknown> | undefined) {
  return row
    ? {
        state: row.state as string,
        error: (row.error as string | null) ?? null,
        at: (row.created_at as Date).toISOString(),
        connection: {
          code: (row.code as string | null) ?? null,
          nameEn: (row.name_en as string | null) ?? null,
          nameAr: (row.name_ar as string | null) ?? null,
        },
      }
    : null;
}

export type DetailPush = ReturnType<typeof detailPushOf>;

/**
 * Each reference field with the value an external system wrote, or the
 * last push attempt when nothing has been written yet.
 */
export function detailReferencesOf(
  formSchema: FormSchema,
  written: Map<string, ReferenceValue> | null,
  push: DetailPush,
) {
  return referenceFields(formSchema).map((f) => {
    const value = written?.get(f.key);
    return {
      fieldKey: f.key,
      labelKey: labelKeyOf(f),
      labelEn: f.labelEn ?? null,
      labelAr: f.labelAr ?? null,
      value: value?.value ?? null,
      writtenAt: value?.writtenAt ?? null,
      connection: value
        ? {
            code: value.connectionCode,
            nameEn: value.connectionNameEn,
            nameAr: value.connectionNameAr,
          }
        : null,
      push: value ? null : push,
    };
  });
}

/** The current deadline with the hours left on it, or null when none runs. */
export function detailDeadlineOf(deadlineRow: DeadlineRow | null, now: Date) {
  return deadlineRow
    ? {
        kind: deadlineRow.kind,
        stepNo: deadlineRow.stepNo,
        dueAt: deadlineRow.dueAt.toISOString(),
        hoursLeft: hoursLeft(deadlineRow.dueAt, now),
        overdue: isOverdue(deadlineRow.dueAt, now),
      }
    : null;
}

/** The form fields this reader may see; reference fields always show. */
export function detailFieldsOf(formSchema: FormSchema, visibleFields: ReadonlySet<string>) {
  return (formSchema.fields ?? [])
    .filter((f) => visibleFields.has(f.key) || f.reference === true)
    .map((f) => ({
      key: f.key,
      labelKey: labelKeyOf(f),
      labelEn: f.labelEn ?? null,
      labelAr: f.labelAr ?? null,
      type: f.type,
      options: f.options ?? [],
      reference: f.reference === true,
    }));
}

/**
 * Holder names and photos obey the viewHandlers masking: a reader without
 * it sees that someone holds the stage, never who.
 */
export function maskedHolders<T extends { id: string; name: string; hasAvatar: boolean }>(
  holders: T[],
  names: boolean,
): { id: string; name: string; hasAvatar: boolean }[] {
  // Masked holders keep only the id: the on-behalf-of name goes too.
  return names ? holders : holders.map((h) => ({ id: h.id, name: '', hasAvatar: false }));
}
