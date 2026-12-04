import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Member-facing permission messages must not name specific top roles. Guards the role-message wording. */
describe('permission messages do not name the top roles', () => {
  const files = ['../../src/application/account-service.ts', '../../src/application/site-service.ts', '../../src/interfaces/http/routes/audit-routes.ts'];
  for (const f of files) {
    it(`${f.split('/').pop()} throws no CFO or GM wording`, () => {
      const source = readFileSync(new URL(f, import.meta.url), 'utf8');
      const offending = source.split('\n').filter((line) => /throw (forbidden|invalid|conflict|notFound|unauthorized)\('[^']*\b(CFO|GM)\b/.test(line));
      expect(offending).toEqual([]);
    });
  }
});
