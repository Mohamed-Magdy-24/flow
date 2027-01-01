import { z } from 'zod';
import { invalid } from '../../shared/errors.js';
import type { AppConfig } from '../../config/env.js';

/**
 * The reason a field was refused, as a code the client translates. A rule of our own reports its own
 * token (name_digits, email_domain); anything else reports the validator's code.
 */
const reasonOf = (issue: z.core.$ZodIssue): string => (issue.code === 'custom' ? issue.message : issue.code);

export { companyEmailField, nameField, numberTextField, signInEmailField } from '../../domain/field-rules.js';

export function parse<S extends z.ZodTypeAny>(schema: S, data: unknown): z.infer<S> {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  const fields: {[key: string]: string} = {};
  // A strict schema that refuses an unknown key and will not say which one is a refusal a person cannot
  // act on: the client sees fields:{_: "unrecognized_keys"} and has to diff the payload by hand. The key
  // names go in the message and in the field map.
  const unknown: string[] = [];
  for (const issue of result.error.issues) {
    if (issue.code === 'unrecognized_keys') {
      for (const key of (issue as unknown as { keys?: string[] }).keys ?? []) {
        unknown.push([...issue.path, key].join('.'));
        fields[[...issue.path, key].join('.') || '_'] = 'unrecognized_key';
      }
      continue;
    }
    fields[issue.path.join('.') || '_'] = reasonOf(issue);
  }
  if (unknown.length > 0) {
    throw invalid(`Unknown field${unknown.length > 1 ? 's' : ''}: ${unknown.join(', ')}. ${unknown.length > 1 ? 'They are' : 'It is'} not part of this request.`, fields);
  }
  // A refusal names what is wrong and where, never "request validation failed": the field map says
  // which values were refused and each one carries its own reason, so the sentence names them too.
  const named = Object.keys(fields).filter((key) => key !== '_');
  const what = named.length === 1 ? '1 value needs fixing' : `${named.length} values need fixing`;
  throw invalid(named.length > 0 ? `${what}: ${named.join(', ')}. Each one says what is wrong.` : 'The request needs a value it did not carry.', fields);
}

/** Reads a query value as a whole number of digits only; anything else (1.5, -2, "abc") gives the fallback. */
export function wholeNumber(value: unknown, fallback: number): number {
  if (value === undefined || value === null || value === '') return fallback;
  const text = String(value);
  if (!/^\d{1,9}$/.test(text)) return fallback;
  return Number(text);
}

export function pageParams(config: AppConfig, query: {[key: string]: unknown}): { limit: number; offset: number; page: number; pageSize: number; totalCap: number } {
  const page = Math.max(1, wholeNumber(query.page, 1));
  const requested = wholeNumber(query.page_size, config.pageSizeDefault) || config.pageSizeDefault;
  const pageSize = Math.min(Math.max(1, requested), config.pageSizeMax);
  return { limit: pageSize, offset: (page - 1) * pageSize, page, pageSize, totalCap: config.listTotalCap };
}
