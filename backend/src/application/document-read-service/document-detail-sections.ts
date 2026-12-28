import type pg from 'pg';
import { paperForecast, type StageHistory } from '../../domain/paper-forecast.js';
import { hoursLeft, isOverdue } from '../../domain/deadline.js';
import { labelKeyOf, type FormSchema } from '../../domain/form-schema.js';
import { referenceFields } from '../../domain/reference-fields.js';
import type { DeadlineRow } from '../../infrastructure/repositories/deadline-repository.js';
import type { ReferenceValue } from '../reference-service.js';

/** The last paper.push call row, in the columns the detail query selects. */
export interface LastPushRow {
  state: string;
  error: string | null;
  created_at: Date;
  code: string | null;
  name_en: string | null;
  name_ar: string | null;
}

/** The last paper.push call for a paper, as the detail view prints it. */
export function detailPushOf(row: LastPushRow | undefined) {
  return row
    ? {
        state: row.state,
        error: row.error ?? null,
        at: row.created_at.toISOString(),
        connection: {
          code: row.code ?? null,
          nameEn: row.name_en ?? null,
          nameAr: row.name_ar ?? null,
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

/**
 * Waiting reason (#22) and forecast (#21) for a paper standing at a stage: the reason its
 * holder wrote (the holder's name only for a reader allowed names), and an estimate from how
 * long decided stages of this same cycle actually took (median per stage).
 */
export async function detailWaitingAndForecast(
  pool: pg.Pool,
  input: { documentId: string; revision: number; stepNo: number; workflowId: string; totalSteps: number; waitingHours: number | null; now: Date; names: boolean },
) {
  let waitingReason: { reason: string; byName: string | null; at: string } | null = null;
  const reasonRow = await pool.query(
    `SELECT si.waiting_reason AS reason, si.waiting_reason_at AS at, u.full_name AS "byName"
       FROM step_instances si LEFT JOIN users u ON u.id = si.waiting_reason_by
      WHERE si.document_id = $1 AND si.revision = $2 AND si.step_no = $3 AND si.decided_at IS NULL
      ORDER BY si.assigned_at DESC LIMIT 1`,
    [input.documentId, input.revision, input.stepNo],
  );
  const rr = reasonRow.rows[0];
  if (rr?.reason) {
    waitingReason = { reason: rr.reason, byName: input.names ? rr.byName ?? null : null, at: new Date(rr.at).toISOString() };
  }
  const history = await pool.query<{ stepNo: number; medianHours: number; samples: number }>(
    `SELECT si.step_no AS "stepNo",
            (percentile_cont(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (si.decided_at - si.assigned_at)) / 3600))::float AS "medianHours",
            count(*)::int AS samples
       FROM step_instances si JOIN documents d ON d.id = si.document_id
      WHERE d.workflow_id = $1 AND si.decided_at IS NOT NULL AND si.assigned_at IS NOT NULL
        AND si.decided_at > si.assigned_at
      GROUP BY si.step_no`,
    [input.workflowId],
  );
  const forecast = paperForecast({
    now: input.now, currentStep: input.stepNo, totalSteps: input.totalSteps,
    waitingHours: input.waitingHours ?? 0, history: history.rows as StageHistory[],
  });
  return { waitingReason, forecast };
}
