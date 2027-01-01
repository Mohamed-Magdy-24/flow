import { describe, expect, it } from 'vitest';
import archiveEn from '../../i18n/en/archive.json';

/**
 * His words: "'Archive base' and 'Add record' are not understood by the user - explain them in plain
 * language." The two buttons are the only way into the archive's two actions, so their names have to say
 * what happens, not what the table is called inside the database.
 */
describe('the archive buttons say what they do', () => {
  it('names the add button after the thing being added', () => {
    expect((archiveEn as { archive: Record<string, string> }).archive.add).toBe('Add an old paper');
  });

  it('names the rule button after the question it answers', () => {
    expect((archiveEn as { archive: Record<string, string> }).archive.ruleButton).toBe('Who may add and see');
  });

  it('uses no word a person has to be taught first', () => {
    for (const label of [(archiveEn as { archive: Record<string, string> }).archive.add, (archiveEn as { archive: Record<string, string> }).archive.ruleButton, (archiveEn as { archive: Record<string, string> }).archive.title, (archiveEn as { archive: Record<string, string> }).archive.subtitle]) {
      expect((label ?? '').toLowerCase()).not.toMatch(/base|record|policy/);
    }
  });
});
