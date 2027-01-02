import { describe, expect, it } from 'vitest';
import { ruleRefusalRows } from './ruleRefusalRows';

/**
 * A refused rule names the part of the rule it refused (subject.userId, condition.0.value). The
 * dialog lists it under the name that part has on screen, so the person fixes the one thing.
 */
const label = (key: string, fallback: string) => (key ? key.replace('rules.field.', '').toUpperCase() : fallback);

describe('a refused rule names the part it refused', () => {
  it('names a top-level part and a nested one by its first segment', () => {
    const rows = ruleRefusalRows({ action: 'That action is not one we know.', 'subject.userId': 'Pick a person.' }, label);
    expect(rows).toEqual([
      { path: 'action', label: 'ACTION', reason: 'That action is not one we know.' },
      { path: 'subject.userId', label: 'SUBJECT', reason: 'Pick a person.' },
    ]);
  });

  it('keeps a path it has no name for, so nothing is dropped', () => {
    expect(ruleRefusalRows({ 'mystery.thing': 'No.' }, label)).toEqual([{ path: 'mystery.thing', label: 'mystery.thing', reason: 'No.' }]);
  });
});
