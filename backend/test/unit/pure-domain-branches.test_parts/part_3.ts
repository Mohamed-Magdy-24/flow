import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadDotEnv } from '../../../src/config/load-dotenv.js';

describe('the .env reader', () => {
  const cwd = process.cwd();
  const keys = ['FLOW_DOTENV_A', 'FLOW_DOTENV_B', 'FLOW_DOTENV_C', 'FLOW_DOTENV_D', 'FLOW_DOTENV_E'];
  let root = '';

  afterEach(() => {
    process.chdir(cwd);
    for (const key of keys) delete process.env[key];
    if (root) rmSync(root, { recursive: true, force: true });
    root = '';
  });

  const nest = (): string => {
    root = mkdtempSync(join(tmpdir(), 'flow-dotenv-'));
    const deep = join(root, 'a', 'b');
    mkdirSync(deep, { recursive: true });
    return deep;
  };

  it('answers null when no candidate file exists', () => {
    process.chdir(nest());
    expect(loadDotEnv()).toBeNull();
  });

  it('reads quoted, bare and equals-carrying values, skipping comments and junk', () => {
    const deep = nest();
    writeFileSync(
      join(deep, '.env'),
      [
        '# a comment',
        '',
        'FLOW_DOTENV_A=bare',
        'FLOW_DOTENV_B="double quoted"',
        "FLOW_DOTENV_C='single quoted'",
        'FLOW_DOTENV_D=key=value=with=equals',
        'FLOW_DOTENV_E = spaced ',
        'NO_EQUALS_HERE',
        '1BAD=nope',
        'BAD-KEY=nope',
      ].join('\r\n'),
    );
    process.chdir(deep);
    expect(loadDotEnv()).toBe(join(deep, '.env'));
    expect(process.env.FLOW_DOTENV_A).toBe('bare');
    expect(process.env.FLOW_DOTENV_B).toBe('double quoted');
    expect(process.env.FLOW_DOTENV_C).toBe('single quoted');
    expect(process.env.FLOW_DOTENV_D).toBe('key=value=with=equals');
    expect(process.env.FLOW_DOTENV_E).toBe('spaced');
  });

  it('never replaces a variable the real environment already set', () => {
    const deep = nest();
    writeFileSync(join(deep, '.env'), 'FLOW_DOTENV_A=from-file\nFLOW_DOTENV_B=\n');
    process.env.FLOW_DOTENV_A = 'from-shell';
    process.chdir(deep);
    loadDotEnv();
    expect(process.env.FLOW_DOTENV_A).toBe('from-shell');
    expect(process.env.FLOW_DOTENV_B).toBe('');
  });

  it('falls back to backend/.env, then to the parent folder, cwd first', () => {
    const deep = nest();
    mkdirSync(join(deep, 'backend'));
    writeFileSync(join(deep, 'backend', '.env'), 'FLOW_DOTENV_A=backend\n');
    writeFileSync(join(root, 'a', '.env'), 'FLOW_DOTENV_A=parent\n');
    process.chdir(deep);
    expect(loadDotEnv()).toBe(join(deep, 'backend', '.env'));
    expect(process.env.FLOW_DOTENV_A).toBe('backend');

    delete process.env.FLOW_DOTENV_A;
    rmSync(join(deep, 'backend', '.env'));
    expect(loadDotEnv()).toBe(join(root, 'a', '.env'));
    expect(process.env.FLOW_DOTENV_A).toBe('parent');
  });
});
