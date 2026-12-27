

import type { FormField } from '../../../shared/api/types';

import { parseNumberInput } from '../../../shared/numerals';

import { Values } from './Values';
export function toPayload(fields: FormField[], values: Values): {[key: string]: unknown} {
  const payload: {[key: string]: unknown} = {};
  for (const f of fields) {
    const raw = (values[f.key] ?? '').trim();
    if (raw === '') continue;
    payload[f.key] = f.type === 'number' ? (parseNumberInput(raw) ?? raw) : raw;
  }
  return payload;
}
