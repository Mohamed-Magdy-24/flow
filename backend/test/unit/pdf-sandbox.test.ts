import { mkdtemp, readFile, rm, writeFile, chmod } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { htmlToPdf } from '../../src/infrastructure/pdf/voucher-pdf.js';

let dir = '';
let fakeChrome = '';
let argsFile = '';

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'flow-chrome-test-'));
  fakeChrome = join(dir, 'fake-chrome');
  argsFile = join(dir, 'args.txt');
  // Stand-in renderer: records its arguments and writes a placeholder PDF to the requested path.
  await writeFile(
    fakeChrome,
    '#!/bin/sh\nout=""\nfor a in "$@"; do case "$a" in --print-to-pdf=*) out="${a#--print-to-pdf=}";; esac; done\nprintf "%s\\n" "$@" > "$FAKE_CHROME_ARGS"\nprintf "%%PDF-1.4 stub" > "$out"\n',
  );
  await chmod(fakeChrome, 0o755);
  process.env.FAKE_CHROME_ARGS = argsFile;
});

afterAll(async () => {
  delete process.env.FAKE_CHROME_ARGS;
  await rm(dir, { recursive: true, force: true });
});

describe('voucher PDF renderer', () => {
  it('keeps the Chrome sandbox on by default', async () => {
    const pdf = await htmlToPdf('<p>x</p>', fakeChrome);
    expect(pdf.toString()).toContain('%PDF');
    const args = await readFile(argsFile, 'utf8');
    expect(args).not.toContain('--no-sandbox');
    expect(args).toContain('--headless=new');
  });

  it('drops the sandbox only when the operator opts out', async () => {
    await htmlToPdf('<p>x</p>', fakeChrome, { noSandbox: true });
    expect(await readFile(argsFile, 'utf8')).toContain('--no-sandbox');
  });
});
