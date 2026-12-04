import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/** Guards the image contract: non-root runtime and pinned OCR/PDF packages. */
const here = path.dirname(fileURLToPath(import.meta.url));
const text = readFileSync(path.resolve(here, '../../Dockerfile'), 'utf8');
const runtime = text.slice(text.lastIndexOf('\nFROM ') + 1);

describe('backend Dockerfile', () => {
  it('runs the server as the non-root node user', () => {
    expect(runtime).toMatch(/^USER node$/m);
    expect(runtime).not.toMatch(/^USER root$/m);
  });

  it('pins every extra OCR and PDF package to an exact version', () => {
    for (const pkg of ['poppler-utils', 'tesseract-ocr', 'tesseract-ocr-data-eng', 'tesseract-ocr-data-ara']) {
      expect(runtime).toMatch(new RegExp(`${pkg}=\\d[\\w.]*-r\\d+`));
    }
  });

  it('pins the base image to an Alpine release instead of a floating tag', () => {
    for (const from of text.match(/^FROM .+$/gm) ?? []) expect(from).toMatch(/node:22-alpine3\.\d+/);
  });
});
