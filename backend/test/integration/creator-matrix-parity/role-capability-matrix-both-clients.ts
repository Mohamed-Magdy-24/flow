import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CAPABILITIES } from '../../../src/domain/capabilities.js';
import { h, tok, ROOT } from './admin-creates-cycle-creator-raises.js';

describe('the role and capability matrix both clients read', () => {
  it('/me carries roleDetails flags for every catalog role, for creator, holder and admin alike', async () => {
    for (const who of ['employee', 'deptmanager', 'cfo']) {
      const me = await h.value.call('GET', '/me', { token: tok[who]! });
      expect(me.status).toBe(200);
      const details = me.body.catalog.roleDetails as { code: string; adminGrantOnly: boolean; topApprover: boolean }[];
      expect(details, who).toBeTruthy();
      expect(details.map((r) => r.code).sort()).toEqual([...me.body.catalog.roles].sort());
      // The flags the screens filter by, as data — including administrator, the one
      // the phone's hardcoded cfo/gm filter used to offer by mistake.
      expect(details.filter((r) => r.adminGrantOnly).map((r) => r.code).sort()).toEqual(['administrator', 'cfo', 'gm']);
      expect(details.filter((r) => r.topApprover).map((r) => r.code).sort()).toEqual(['cfo', 'gm']);
      for (const c of CAPABILITIES) expect(typeof me.body.effective[c.key], `${who} ${c.key}`).toBe('boolean');
    }
  });

  it('neither client hardcodes the admin-grant-only roles; both filter on the catalogue flag', () => {
    const usersDir = path.join(ROOT, 'mobile/lib/features/settings/presentation/views');
    const mobileDtosDir = path.join(ROOT, 'mobile/lib/features/settings/presentation/dtos');
    const mobileUsers = [
      readFileSync(path.join(usersDir, 'users_screen.dart'), 'utf8'),
      ...readdirSync(path.join(usersDir, 'users_screen_widgets')).filter((f) => f.endsWith('.dart')).map((f) => readFileSync(path.join(usersDir, 'users_screen_widgets', f), 'utf8')),
      // The catalogue-flag filter lives in the screen DTO, not the widgets.
      ...readdirSync(mobileDtosDir).filter((f) => f.endsWith('.dart')).map((f) => readFileSync(path.join(mobileDtosDir, f), 'utf8')),
    ].join('\n');
    const webUsersDir = path.join(ROOT, 'web/src/features/settings/UsersPage');
    const webUsers = [
      readFileSync(path.join(ROOT, 'web/src/features/settings/UsersPage.tsx'), 'utf8'),
      ...readdirSync(webUsersDir).filter((f) => f.endsWith('.tsx')).map((f) => readFileSync(path.join(webUsersDir, f), 'utf8')),
    ].join('\n');
    for (const [name, src] of [['mobile', mobileUsers], ['web', webUsers]] as const) {
      expect(src, name).toContain('adminGrantOnly');
      expect(src, name).not.toMatch(/!=\s*'cfo'|!==\s*'cfo'|!=\s*"cfo"/);
      expect(src, name).not.toMatch(/!=\s*'gm'|!==\s*'gm'|!=\s*"gm"/);
    }
    // The phone's offline fallback mirrors the seeded catalogue, flags included, so a
    // missing catalog cannot silently offer a top role or hide a stage role.
    const appConfig = readFileSync(path.join(ROOT, 'mobile/lib/core/config/app_config.dart'), 'utf8');
    for (const code of ['cfo', 'gm', 'administrator']) expect(appConfig).toContain(`'${code}'`);
    expect(appConfig).toContain('adminGrantOnly');
  });

  it('motion is always full: no reduced-motion mode anywhere', () => {
    const motion = readFileSync(path.join(ROOT, 'web/src/design-system/tokens/motion.css'), 'utf8');
    const skeleton = readFileSync(path.join(ROOT, 'web/src/design-system/components/Skeleton/Skeleton.css'), 'utf8');
    expect(skeleton).not.toContain('prefers-reduced-motion');
    expect(motion).not.toContain('prefers-reduced-motion');
    const canvas = readFileSync(path.join(ROOT, 'web/src/features/settings/CanvasBoard.css'), 'utf8');
    expect(canvas).not.toMatch(/transition:[^;]*\d+ms/);
    expect(motion).toContain('--duration-draw:');
    const motionDir = path.join(ROOT, 'web/src/design-system/components/Motion'); const motionCss = readdirSync(motionDir).filter((f) => f.endsWith('.css')).sort().map((f) => readFileSync(path.join(motionDir, f), 'utf8')).join('\n');
    expect(motionCss.match(/var\(--duration-draw\)/g)!.length).toBeGreaterThanOrEqual(2);
  });
});
