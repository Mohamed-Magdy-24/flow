import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The signature contract between the backend and both clients. The web once
 * read `active` where the backend sends `isActive`, and sent `label: null`
 * where the schema took only a string — each side's own tests passed while
 * the feature was broken between them. This test pins the wire shape on
 * every side so the three cannot drift apart again.
 */
const ROOT = resolve(__dirname, '../../..');
const readModule = (path: string): string => {
  const stem = path.replace(/\.ts$/, '');
  let extra = '';
  try { extra = readdirSync(join(ROOT, stem)).filter((f) => f.endsWith('.ts')).sort().map((f) => readFileSync(join(ROOT, stem, f), 'utf8')).join('\n'); } catch { /* no module directory */ }
  return readFileSync(join(ROOT, path), 'utf8') + '\n' + extra;
};
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('signature wire contract (backend, web, mobile)', () => {
  it('the backend view carries isActive and a string label', () => {
    const service = readModule('backend/src/application/signature-service.ts');
    expect(service).toContain('isActive: boolean');
    expect(service).toContain('label: string');
    const routes = readModule('backend/src/interfaces/http/routes/signature-routes.ts');
    expect(routes).toContain("app.patch('/me/signatures/:id'");
    expect(routes).toContain("app.get('/me/signatures/:id/image'");
  });

  it('the web reads isActive, never sends label: null, and can rename/replace', () => {
    const typeModules = readdirSync(join(ROOT, 'web/src/shared/api/types'))
      .filter((name) => name.endsWith('.ts'))
      .sort()
      .map((name) => read(`web/src/shared/api/types/${name}`))
      .join('\n');
    const types = `${read('web/src/shared/api/types.ts')}\n${typeModules}`;
    const mine = /export interface MySignature \{[^}]+\}/.exec(types)?.[0] ?? '';
    expect(mine).toContain('isActive: boolean');
    expect(mine).toContain('label: string;');
    expect(mine).not.toContain('active: boolean');
    const queryModules = readdirSync(join(ROOT, 'web/src/shared/api/queries'))
      .filter((name) => name.endsWith('.ts'))
      .sort()
      .map((name) => read(`web/src/shared/api/queries/${name}`))
      .join('\n');
    const queries = `${read('web/src/shared/api/queries.ts')}\n${queryModules}`;
    expect(queries).toContain('updateMySignature');
    expect(queries).toContain("method: 'PATCH'");
    expect(queries).not.toContain('label?: string | null');
    const cardModules = readdirSync(join(ROOT, 'web/src/features/account/SignatureCard'))
      .filter((name) => name.endsWith('.tsx'))
      .sort()
      .map((name) => read(`web/src/features/account/SignatureCard/${name}`))
      .join('\n');
    const card = [
      read('web/src/features/account/SignatureCard.tsx'),
      cardModules,
      read('web/src/features/account/SignatureCardViews.tsx'),
      read('web/src/features/account/useSignatureCard.ts'),
    ].join('\n');
    expect(card).toContain('signature.isActive');
    expect(card).not.toContain('label: label.trim() || null');
    expect(card).toContain('updateMySignature');
  });

  it('mobile reads the image route, sends a label, and patches rename/replace', () => {
    const networkDir = join(ROOT, 'mobile/lib/core/network');
    const paths = readdirSync(networkDir)
      .filter((name) => name.endsWith('_paths.dart'))
      .sort()
      .map((name) => read(`mobile/lib/core/network/${name}`))
      .join('\n');
    expect(paths).toContain("'/me/signatures/$id/image'");
    const repo = read('mobile/lib/features/settings/data/repositories/profile_repository_impl.dart');
    expect(repo).toContain('mySignatureImage');
    expect(repo).toContain("'label': ?(trimmed == null || trimmed.isEmpty ? null : trimmed)");
    expect(repo).toContain('updateSignature');
    expect(repo).toContain('_api.patch');
  });

  it('stored signatures are PNG only on every client; a photo is never sent raw', () => {
    const docRepo = read('mobile/lib/features/documents/data/repositories/document_repository_impl.dart');
    expect(docRepo).toContain("'mime': 'image/png'");
    expect(docRepo).not.toContain("?? 'image/png'");
    const screen = read('mobile/lib/features/documents/presentation/views/document_screen.dart');
    expect(screen).not.toContain('return base64Encode(bytes)');
    const webValueModules = readdirSync(join(ROOT, 'web/src/features/documents/signatureImage'))
      .filter((name) => name.endsWith('.ts'))
      .sort()
      .map((name) => read(`web/src/features/documents/signatureImage/${name}`))
      .join('\n');
    const webValue = `${read('web/src/features/documents/signatureImage.ts')}\n${webValueModules}`;
    expect(webValue).toContain("mime: 'image/png';");
    expect(webValue).not.toContain("'image/png' | 'image/jpeg'");
  });
});
