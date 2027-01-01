import type pg from 'pg';
import { withTransaction } from '../../infrastructure/db/pool.js';
import type { NotificationRepository } from '../../infrastructure/repositories/notification-repository.js';

/**
 * The refusals a paper meets while it walks its cycle, and which the person who raised it must hear
 * about (his cycle cases: "any problem mid-cycle: the notification names the problem and its cause").
 * Only refusals about the paper's own content are here: a permission refusal is the actor's business,
 * and telling the creator about a stranger's attempt would only be a way to make noise.
 */
const PROBLEM_MARKERS = ['budget', 'attachments', 'signature', 'amount', 'field'] as const;

export function problemOf(err: unknown): { code: string; message: string } | null {
  const fields = (err as { fields?: {[key: string]: unknown} } | null)?.fields;
  if (!fields || typeof fields !== 'object') return null;
  const marker = PROBLEM_MARKERS.find((key) => key in fields);
  if (!marker) return null;
  const message = (err as { message?: unknown }).message;
  return { code: String(fields[marker] ?? marker), message: typeof message === 'string' ? message : '' };
}

/**
 * Told after the action's own transaction has rolled back, in its own transaction, so the notice is
 * written for a paper whose state did not change.
 */
export async function notifyPaperProblem(
  pool: pg.Pool,
  notifications: NotificationRepository,
  input: { documentId: string; actorId: string; problem: { code: string; message: string } },
): Promise<void> {
  const r = await pool.query(
    `SELECT d.creator_id AS "creatorId", t.code AS "typeCode", d.number
     FROM documents d JOIN document_types t ON t.id = d.doc_type_id WHERE d.id = $1`,
    [input.documentId],
  );
  const row = r.rows[0] as { creatorId: string; typeCode: string; number: string | null } | undefined;
  if (!row || row.creatorId === input.actorId) return;
  await notifications.insertMany(pool, [{
    userId: row.creatorId,
    documentId: input.documentId,
    event: 'paper_problem',
    payload: { typeCode: row.typeCode, number: row.number ?? '', code: input.problem.code, comment: input.problem.message },
  }]);
}

/**
 * Runs one paper action and, when it is refused over the paper's own content, tells the creator before
 * the refusal travels on to whoever tried the action. The notice is written after the action's
 * transaction has rolled back, in its own, so the paper it names is the paper as it still stands.
 */
export async function runWithProblemNotice(
  pool: pg.Pool,
  notifications: NotificationRepository,
  who: { documentId: string; actorId: string },
  body: (tx: pg.PoolClient) => Promise<void>,
): Promise<void> {
  try {
    await withTransaction(pool, body);
  } catch (err) {
    const problem = problemOf(err);
    if (problem) await notifyPaperProblem(pool, notifications, { ...who, problem });
    throw err;
  }
}
