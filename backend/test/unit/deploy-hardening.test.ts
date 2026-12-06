import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/** Guards the deployment contract: container hardening, ignore rules, secret-free images, pinned CI actions and the audit gate. */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const read = (rel: string) => readFileSync(path.join(root, rel), 'utf8');

/** The text of one service block in docker-compose.yml (from its name line to the next service). */
function serviceBlock(compose: string, name: string): string {
  const start = compose.search(new RegExp(`^  ${name}:\\s*$`, 'm'));
  expect(start, `service ${name} exists`).toBeGreaterThanOrEqual(0);
  const rest = compose.slice(start + 1);
  const next = rest.search(/^(  [a-z][\w-]*:\s*$|volumes:\s*$)/m);
  return next < 0 ? compose.slice(start) : compose.slice(start, start + 1 + next);
}

describe('docker-compose hardening', () => {
  const compose = read('docker-compose.yml');
  for (const svc of ['db', 'migrate', 'api', 'web']) {
    it(`${svc} cannot gain privileges`, () => {
      expect(serviceBlock(compose, svc)).toMatch(/no-new-privileges:true/);
    });
  }
  for (const svc of ['migrate', 'api', 'web']) {
    it(`${svc} has a read-only root filesystem with writable temp space only, and no Linux capabilities`, () => {
      const block = serviceBlock(compose, svc);
      expect(block).toMatch(/read_only: true/);
      expect(block).toMatch(/tmpfs: \[\/tmp/);
      expect(block).toMatch(/cap_drop: \[ALL\]/);
    });
  }
});

describe('cookie defaults', () => {
  it('the shipped compose file and env example mark the sign-in cookie Secure by default', () => {
    expect(read('docker-compose.yml')).toMatch(/COOKIE_SECURE: \$\{COOKIE_SECURE:-true\}/);
    expect(read('.env.example')).toMatch(/^COOKIE_SECURE=true$/m);
  });
});

describe('images carry no secrets and ignore env files', () => {
  for (const ctx of ['backend', 'web']) {
    it(`${ctx}/.dockerignore keeps .env files out of the build context`, () => {
      const lines = read(`${ctx}/.dockerignore`).split('\n').map((l) => l.trim());
      expect(lines).toContain('.env');
      expect(lines).toContain('.env.*');
    });
  }

  for (const df of ['backend/Dockerfile', 'web/Dockerfile']) {
    it(`${df} has no secret-looking build args or environment values`, () => {
      const text = read(df);
      expect(text).not.toMatch(/^(ARG|ENV)\s+\S*(SECRET|PASSWORD|TOKEN|API_KEY|PRIVATE)/im);
    });
  }
});

describe('CI workflows', () => {
  const dir = path.join(root, '.github/workflows');
  const files = readdirSync(dir).filter((f) => f.endsWith('.yml'));

  it('every action is pinned to a full commit SHA', () => {
    for (const f of files) {
      const uses = read(`.github/workflows/${f}`).match(/uses: \S+/g) ?? [];
      for (const u of uses) expect(u, `${f}: ${u}`).toMatch(/@[0-9a-f]{40}\b/);
    }
  });

  it('the main CI runs with read-only repository access and no persisted checkout credentials', () => {
    const ci = read('.github/workflows/ci.yml');
    expect(ci).toMatch(/^permissions:\n  contents: read$/m);
    expect(ci.match(/persist-credentials: false/g)?.length).toBe(ci.match(/uses: actions\/checkout@/g)?.length);
  });

  it('the main CI fails on high or critical advisories for both packages', () => {
    const ci = read('.github/workflows/ci.yml');
    expect(ci).toMatch(/npm audit --audit-level=high/);
    expect(ci.match(/npm audit --audit-level=high/g)?.length).toBe(2);
  });
});

describe('image package pins', () => {
  it('pins every apk package, chromium included, to an exact version', () => {
    const df = read('backend/Dockerfile');
    const block = df.slice(df.indexOf('apk add'), df.indexOf('mkdir -p /data'));
    const pkgs = block.match(/^\s+[a-z][\w.-]*(=\S+)?\s*\\?$/gm) ?? [];
    expect(pkgs.length).toBeGreaterThan(3);
    for (const line of pkgs) expect(line, line).toMatch(/=\d/);
    expect(block).toMatch(/chromium=\d+\.\d+\.\d+\.\d+-r\d+/);
  });
});
