import type { z } from 'zod';
import { invalid } from '../../shared/errors.js';
import type { AppConfig } from '../../config/env.js';

export function parse<S extends z.ZodTypeAny>(schema: S, data: unknown): z.infer<S> {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) fields[issue.path.join('.') || '_'] = issue.code;
  throw invalid('Request validation failed', fields);
}

export function pageParams(config: AppConfig, query: Record<string, unknown>): { limit: number; offset: number; page: number; pageSize: number; totalCap: number } {
  const page = Math.max(1, Number(query.page ?? 1) || 1);
  const requested = Number(query.page_size ?? config.pageSizeDefault) || config.pageSizeDefault;
  const pageSize = Math.min(Math.max(1, requested), config.pageSizeMax);
  return { limit: pageSize, offset: (page - 1) * pageSize, page, pageSize, totalCap: config.listTotalCap };
}
