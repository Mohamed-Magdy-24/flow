import type pg from 'pg';
import type { Db } from '../../db/pool.js';

export interface EtaSubmissionRow {
  attempt: number;
  environment: 'preproduction' | 'production';
  httpStatus: number | null;
  outcome: 'accepted' | 'rejected' | 'failed';
  submissionUuid: string | null;
  etaUuid: string | null;
  longId: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  correlationId: string | null;
  requestedAt: string;
}

export const iso = (value: Date | string | null): string | null =>
  value === null ? null : value instanceof Date ? value.toISOString() : value;

export type EtaDb = Db | pg.Pool;
