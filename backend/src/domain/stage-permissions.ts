import { z } from 'zod';
import { invalid } from '../shared/errors.js';
import type { Principal } from './authorization.js';

/**
 * Per-stage view/edit permission matrix (#41): who, beyond the stage holder,
 * may open a paper while it stands at a stage, and who may edit its content
 * while it stands there. Edit implies view. The matrix never grants a
 * decision — approving stays with the holder — and it never reopens a factory
 * a deny closes or a field a rule withholds; those checks run where they
 * always ran, after this one.
 */
export interface StagePermissions {
  readonly viewRoleCodes: readonly string[];
  readonly editRoleCodes: readonly string[];
  readonly viewUserIds: readonly string[];
  readonly editUserIds: readonly string[];
}

export const EMPTY_STAGE_PERMISSIONS: StagePermissions = {
  viewRoleCodes: [],
  editRoleCodes: [],
  viewUserIds: [],
  editUserIds: [],
};

const ROLE_CODE = /^[a-z][a-z0-9_]{0,39}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_PER_LIST = 20;

function cleanList(raw: unknown, ok: (value: string) => boolean, field: string): string[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) throw invalid('Stage permissions must be lists', { stagePermissions: field });
  const values = raw.map((value) => (typeof value === 'string' ? value.trim() : ''));
  if (values.some((value) => !ok(value))) {
    throw invalid('Stage permissions name an unknown role or person', { stagePermissions: field });
  }
  const unique = [...new Set(values)];
  if (unique.length > MAX_PER_LIST) {
    throw invalid('A stage permission list holds at most 20 entries', { stagePermissions: field });
  }
  return unique.sort();
}

/**
 * Reads the matrix a canvas node carries. Absent means empty (the behaviour
 * every existing cycle has); present-but-malformed is refused, never silently
 * dropped, so a save cannot quietly widen or narrow who may open a paper.
 */
export function parseStagePermissions(raw: unknown): StagePermissions {
  if (raw === undefined || raw === null) return EMPTY_STAGE_PERMISSIONS;
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw invalid('Stage permissions must be an object', { stagePermissions: 'invalid' });
  }
  const record = raw as { [key: string]: unknown };
  const known = new Set(['viewRoleCodes', 'editRoleCodes', 'viewUserIds', 'editUserIds']);
  if (Object.keys(record).some((key) => !known.has(key))) {
    throw invalid('Stage permissions carry an unknown list', { stagePermissions: 'unknown' });
  }
  return {
    viewRoleCodes: cleanList(record.viewRoleCodes, (v) => ROLE_CODE.test(v), 'viewRoleCodes'),
    editRoleCodes: cleanList(record.editRoleCodes, (v) => ROLE_CODE.test(v), 'editRoleCodes'),
    viewUserIds: cleanList(record.viewUserIds, (v) => UUID.test(v), 'viewUserIds'),
    editUserIds: cleanList(record.editUserIds, (v) => UUID.test(v), 'editUserIds'),
  };
}

/** The matrix as stored columns / wire DTO, always with all four lists. */
export function stagePermissionsDto(matrix: StagePermissions): StagePermissions {
  return {
    viewRoleCodes: [...matrix.viewRoleCodes],
    editRoleCodes: [...matrix.editRoleCodes],
    viewUserIds: [...matrix.viewUserIds],
    editUserIds: [...matrix.editUserIds],
  };
}

export function stagePermissionsEmpty(matrix: StagePermissions): boolean {
  return (
    matrix.viewRoleCodes.length === 0 &&
    matrix.editRoleCodes.length === 0 &&
    matrix.viewUserIds.length === 0 &&
    matrix.editUserIds.length === 0
  );
}

/** May this account edit a paper standing at a stage with this matrix? */
export function stageMayEdit(p: Principal, matrix: StagePermissions): boolean {
  if (p.mustChangePassword) return false;
  return matrix.editUserIds.includes(p.id) || p.roles.some((role) => matrix.editRoleCodes.includes(role));
}

/** May this account open a paper standing at a stage with this matrix? Edit implies view. */
export function stageMayView(p: Principal, matrix: StagePermissions): boolean {
  if (p.mustChangePassword) return false;
  return (
    stageMayEdit(p, matrix) ||
    matrix.viewUserIds.includes(p.id) ||
    p.roles.some((role) => matrix.viewRoleCodes.includes(role))
  );
}

/** One comparable string, so a matrix change versions a cycle like a route change. */
export function stagePermissionsSignature(matrix: StagePermissions): string {
  return [
    [...matrix.viewRoleCodes].sort().join(','),
    [...matrix.editRoleCodes].sort().join(','),
    [...matrix.viewUserIds].sort().join(','),
    [...matrix.editUserIds].sort().join(','),
  ].join('/');
}

/** Wire shape of the matrix, shared by the type editor and configuration files. */
export const stagePermissionsSchema = z
  .object({
    viewRoleCodes: z.array(z.string().regex(ROLE_CODE)).max(MAX_PER_LIST).default([]),
    editRoleCodes: z.array(z.string().regex(ROLE_CODE)).max(MAX_PER_LIST).default([]),
    viewUserIds: z.array(z.string().uuid()).max(MAX_PER_LIST).default([]),
    editUserIds: z.array(z.string().uuid()).max(MAX_PER_LIST).default([]),
  })
  .strict()
  .default({ viewRoleCodes: [], editRoleCodes: [], viewUserIds: [], editUserIds: [] });
