import type pg from 'pg';
import type { AutomationRepository } from '../infrastructure/repositories/automation-repository.js';
import { eventDedupeKey, type AutomationTriggerType } from '../domain/automation-policy.js';
import { triggerOf } from '../domain/automation-definition.js';
import type { Db } from '../infrastructure/db/pool.js';
import type { Logger } from './ports.js';

/**
 * The paper side of the engine: the events a change writes in its own transaction, and the two clocks
 * the engine has to watch itself (a deadline passing, a schedule's slot opening).
 *
 * An event is written only when a live workflow listens for its type, which one indexed question
 * answers. If writing it fails, the paper change still commits and the failure is logged with its
 * reason code: a paper is never lost because an automation could not be told.
 */
export interface PaperSnapshot {
  readonly id: string | null;
  readonly number: string | null;
  readonly typeCode: string | null;
  readonly status: string | null;
  readonly step: number | null;
  readonly amount: string | null;
  readonly currency: string | null;
  readonly siteId: string | null;
  readonly departmentId: string | null;
  readonly creatorId: string | null;
  readonly summary: string | null;
  readonly fields: Record<string, unknown>;
}

export interface AutomationEventInput {
  readonly type: AutomationTriggerType;
  readonly documentId: string | null;
  readonly siteId: string | null;
  readonly actorId: string | null;
  readonly paper: PaperSnapshot | null;
  readonly trigger: Record<string, unknown>;
  readonly event?: Record<string, unknown>;
  readonly dedupeKey: string;
}

export class AutomationEvents {
  constructor(
    private readonly pool: pg.Pool,
    private readonly repo: AutomationRepository,
    private readonly log: Logger,
  ) {}

  /**
   * Writes the event inside the caller's transaction. Returns the event id, or null when nothing
   * listens for this trigger or the same event was already written.
   */
  async emit(tx: Db, input: AutomationEventInput): Promise<string | null> {
    try {
      if (!(await this.repo.hasSubscriber(tx, input.type))) return null;
      return await this.repo.insertEvent(tx, {
        type: input.type,
        documentId: input.documentId,
        siteId: input.siteId,
        actorId: input.actorId,
        payload: { paper: input.paper, trigger: input.trigger, event: input.event ?? {} },
        dedupeKey: input.dedupeKey,
      });
    } catch (err) {
      this.log.error(
        { reasonCode: 'event_write_failed', type: input.type, documentId: input.documentId, err: messageOf(err) },
        'automation event could not be written; the paper change itself is unaffected',
      );
      return null;
    }
  }

  /** A paper as the engine sees it at this moment: what a condition and a template can read. */
  snapshot(doc: {
    id: string;
    number: string | null;
    status: string;
    currentStep: number | null;
    amount: string | null;
    currency: string | null;
    siteId: string;
    departmentId: string | null;
    creatorId: string;
    summary: string;
    payload: Record<string, unknown>;
  }, typeCode: string | null): PaperSnapshot {
    return {
      id: doc.id,
      number: doc.number,
      typeCode,
      status: doc.status,
      step: doc.currentStep,
      amount: doc.amount,
      currency: doc.currency,
      siteId: doc.siteId,
      departmentId: doc.departmentId,
      creatorId: doc.creatorId,
      summary: doc.summary,
      fields: doc.payload ?? {},
    };
  }

  /**
   * A deadline that has passed, once per document, revision, kind and stage. The row in
   * document_deadlines is the record; the event only says it is now past.
   */
  async sweepDeadlines(limit = 100): Promise<number> {
    const due = await this.pool.query<{ document_id: string; site_id: string; kind: string; step_no: number | null; revision: number; due_at: Date }>(
      `SELECT d.id AS document_id, d.site_id, dd.kind, dd.step_no, dd.revision, dd.due_at
         FROM document_deadlines dd JOIN documents d ON d.id = dd.document_id
        WHERE dd.closed_at IS NULL AND dd.due_at <= now()
        ORDER BY dd.due_at LIMIT $1`,
      [limit],
    );
    let written = 0;
    for (const row of due.rows) {
      const id = await this.repo.insertEvent(this.pool, {
        type: 'deadline_passed',
        documentId: row.document_id,
        siteId: row.site_id,
        actorId: null,
        payload: {
          paper: { id: row.document_id, siteId: row.site_id },
          trigger: { kind: row.kind, step: row.step_no, revision: row.revision, dueAt: row.due_at.toISOString() },
          event: { kind: row.kind, step: row.step_no, revision: row.revision, dueAt: row.due_at.toISOString() },
        },
        dedupeKey: eventDedupeKey({ type: 'deadline_passed', subject: row.document_id, revision: row.revision, slot: `${row.kind}:${row.step_no ?? 0}` }),
      });
      if (id) written += 1;
    }
    return written;
  }

  /**
   * A schedule's slot. One event per slot per workflow: the same minute never opens the same slot
   * twice, whatever the tick does.
   */
  async sweepSchedules(now = new Date()): Promise<number> {
    const live = await this.repo.subscribers(this.pool, 'schedule');
    let written = 0;
    for (const { workflowId, versionId } of live) {
      const version = await this.repo.version(this.pool, versionId);
      if (!version) continue;
      const trigger = triggerOf(version.definition);
      if (!trigger || trigger.config.type !== 'schedule' || !trigger.config.schedule) continue;
      const slot = slotOf(trigger.config.schedule, now);
      if (!slot) continue;
      const id = await this.repo.insertEvent(this.pool, {
        type: 'schedule',
        documentId: null,
        siteId: null,
        actorId: null,
        payload: { paper: null, trigger: { kind: 'schedule', slot }, event: { slot } },
        dedupeKey: eventDedupeKey({ type: 'schedule', subject: workflowId, slot }),
      });
      if (id) written += 1;
    }
    return written;
  }
}

/** The slot the clock is in, or null when this minute is not one: a daily schedule opens once a day. */
export function slotOf(schedule: { kind: 'every_minutes'; minutes: number } | { kind: 'daily'; time: string }, now: Date): string | null {
  if (schedule.kind === 'every_minutes') {
    const minutes = Math.floor(now.getTime() / 60_000);
    return `m${Math.floor(minutes / schedule.minutes)}`;
  }
  const [hour, minute] = schedule.time.split(':').map(Number) as [number, number];
  if (now.getHours() !== hour || now.getMinutes() !== minute) return null;
  return `d${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
