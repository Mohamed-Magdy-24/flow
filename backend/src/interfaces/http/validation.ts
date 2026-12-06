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

/** Reads a query value as a whole number of digits only; anything else (1.5, -2, "abc") gives the fallback. */
export function wholeNumber(value: unknown, fallback: number): number {
  if (value === undefined || value === null || value === '') return fallback;
  const text = String(value);
  if (!/^\d{1,9}$/.test(text)) return fallback;
  return Number(text);
}

export function pageParams(config: AppConfig, query: Record<string, unknown>): { limit: number; offset: number; page: number; pageSize: number; totalCap: number } {
  const page = Math.max(1, wholeNumber(query.page, 1));
  const requested = wholeNumber(query.page_size, config.pageSizeDefault) || config.pageSizeDefault;
  const pageSize = Math.min(Math.max(1, requested), config.pageSizeMax);
  return { limit: pageSize, offset: (page - 1) * pageSize, page, pageSize, totalCap: config.listTotalCap };
}
