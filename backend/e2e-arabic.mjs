/**
 * Arabic in the running app, with a session inside it.
 *
 * The unit tests check Arabic strings and direction on components. This boots the real API and the real
 * web app against a seeded database, signs in, switches the account's language to Arabic the way a person
 * does (the account's own setting), and reads the rendered pages: the direction of the document, and the
 * headings of each screen. A heading that comes back in Latin letters on an Arabic screen is the failure
 * this exists to catch.
 */
import { spawn } from 'node:child_process';
import EmbeddedPostgres from 'embedded-postgres';
// playwright-core is installed with the web app, so it is loaded from there; a bare import is tried
// first, which is what a machine that installs it at the root would resolve.
const { chromium } = await import('playwright-core').catch(() =>
  import(new URL('../web/node_modules/playwright-core/index.mjs', import.meta.url).href));
import { mkdirSync } from 'node:fs';

const PORT = 55433;
const API = 'http://localhost:4001';
const WEB = 'http://localhost:5174';
const SHOTS = '/downloads/flow-ui-ar';
const PW = 'Correct-Horse-Battery-9';
const CHROME = '/usr/bin/google-chrome';
const log = (ok, name, extra = '') => console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ` (${extra})` : ''}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ARABIC = /[\u0600-\u06FF]/;
/** `narrow` runs only the normal-person pass; `full` runs the finance screens and then it. */
const MODE = process.env.MODE ?? 'full';

mkdirSync(SHOTS, { recursive: true });
const db = new EmbeddedPostgres({ databaseDir: '/tmp/flow-ar-pg/data', user: 'flow', password: 'flow-test', port: PORT, persistent: false, onLog: () => {}, onError: () => {} });
await db.initialise();
await db.start();
const url = `postgres://flow:flow-test@localhost:${PORT}/postgres`;
const env = {
  ...process.env, NODE_ENV: 'development', PORT: '4001', HOST: '127.0.0.1', DATABASE_URL: url,
  JWT_ACCESS_SECRET: 'local-ar-secret-local-ar-secret-12345678', JWT_ACCESS_TTL_SECONDS: '900', REFRESH_TTL_DAYS: '30',
  CORS_ORIGINS: WEB, PAGE_SIZE_DEFAULT: '25', PAGE_SIZE_MAX: '100', ATTACHMENTS_DIR: '/tmp/flow-ar-att',
  ATTACHMENT_MAX_BYTES: '10485760', CHAT_EDIT_MINUTES: '5', CHROME_PATH: CHROME, WEB_URL: WEB, COOKIE_SECURE: 'false',
  SEED_DEMO: 'true', SEED_DEMO_PASSWORD: PW, SEED_EMAIL_DOMAIN: 'flow.test', LOG_LEVEL: 'warn',
};
const HERE = new URL('.', import.meta.url).pathname;
const run = (cmd, args, opts = {}) => new Promise((resolve, reject) => {
  const p = spawn(cmd, args, { cwd: HERE, env, ...opts });
  let out = '';
  p.stdout.on('data', (d) => (out += d));
  p.stderr.on('data', (d) => (out += d));
  p.on('exit', (code) => (code === 0 ? resolve(out) : reject(new Error(`${cmd} ${args.join(' ')} exited ${code}: ${out.slice(-600)}`))));
});
const wait = async (u, tries = 90) => { for (let i = 0; i < tries; i++) { try { const r = await fetch(u); if (r.status < 500) return true; } catch {} await sleep(500); } return false; };

let api, web, browser;
try {
  await run('npx', ['tsx', 'src/infrastructure/db/migrate-cli.ts']);
  await run('npx', ['tsx', 'src/infrastructure/db/seed-cli.ts']);
  api = spawn('npx', ['tsx', 'src/main.ts'], { cwd: HERE, env, stdio: 'ignore' });
  web = spawn('npm', ['run', 'dev', '--', '--port', '5174', '--strictPort'], { cwd: new URL('../web/', import.meta.url).pathname, env: { ...process.env, VITE_API_URL: `${API}/api/v1` }, stdio: 'ignore' });
  if (!(await wait(`${API}/health`)) || !(await wait(WEB))) throw new Error('the app did not come up');

  const login = async (email) => {
    const r = await fetch(`${API}/api/v1/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: PW }) });
    const body = await r.json();
    return body.accessToken ?? body.token;
  };
  const call = async (token, method, path, body) => {
    const r = await fetch(`${API}/api/v1${path}`, {
      method, headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: r.status, body: r.status === 204 ? null : await r.json() };
  };

  // One paper that really finished, so the decision-time screen has a card to draw in Arabic instead of
  // only its empty state: raised by an employee, approved by his department manager.
  const employee = await login('employee@flow.test');
  const manager = await login('deptmanager@flow.test');
  const sites = await call(employee, 'GET', '/sites');
  const siteId = sites.body?.items?.[0]?.id;
  const made = await call(employee, 'POST', '/documents', {
    typeCode: 'CDV', siteId, summary: 'ورقة لمتوسط وقت القرار', amount: '120.00', currency: 'EGP',
    payload: { payee: 'Delta', paymentMethod: 'cash', purpose: 'Arabic decision time' },
  });
  const docId = made.body?.id;
  if (docId) {
    const detail = await call(employee, 'GET', `/documents/${docId}`);
    await call(employee, 'POST', `/documents/${docId}/submit`, { version: detail.body?.version });
    const forManager = await call(manager, 'GET', `/documents/${docId}`);
    await call(manager, 'POST', `/documents/${docId}/approve`, { version: forManager.body?.version });
  }

  browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu', '--proxy-server=direct://', '--proxy-bypass-list=*'] });
  if (MODE !== 'narrow') {
  const token = await login('cfo@flow.test');
  // The language belongs to the account, so it is switched the way a person switches it.
  await call(token, 'PATCH', '/me', { locale: 'ar' });

  const ctx = await browser.newContext({ viewport: { width: 1360, height: 1000 }, locale: 'ar-EG' });
  const page = await ctx.newPage();
  await page.goto(`${WEB}/login`);
  await page.locator('input[type="email"], input[name="email"], input[autocomplete="username"]').first().fill('cfo@flow.test');
  await page.locator('input[type="password"]').first().fill(PW);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForTimeout(2500);
  // The welcome tour covers the app until the account is done with it. Skip it the way a person does.
  // The welcome tour and the role tutorial are per-account flags in the browser. A person who has
  // finished them never sees the card again, so the check marks them finished the same way the app does
  // and then reloads, instead of clicking through twelve screens.
  const me = await call(token, 'GET', '/me');
  const userId = me.body?.user?.id ?? me.body?.id;
  await page.evaluate((id) => {
    localStorage.setItem(`flow.onboarding.completed.${id}`, '1');
    localStorage.removeItem(`flow.roleTutorial.pending.${id}`);
  }, userId);
  await page.reload();
  await page.waitForTimeout(2500);

  const screens = MODE === 'narrow' ? [] : [
    ['/dashboards', 'لوحات'],
    ['/dashboards/decision-time', 'متوسط'],
    ['/tracking', 'تتبع'],
    ['/archive', 'أرشيف'],
    ['/monitoring', 'متابعة'],
  ];
  for (const [path, expected] of screens) {
    await page.goto(`${WEB}${path}`);
    // Wait for the screen's own title: a dev server compiles on demand, so a fixed sleep races it.
    await page.locator('.page-header__title').first().waitFor({ state: 'visible', timeout: 6000 }).catch(() => {});
    await page.waitForTimeout(600);
    const dir = await page.evaluate(() => document.documentElement.dir);
    const lang = await page.evaluate(() => document.documentElement.lang);
    // The screen's own title, not the greeting the shell shows above it.
    const heading = (await page.locator('.page-header__title').first().textContent().catch(() => '')) ?? '';
    const name = path.replace(/\//g, '_') || 'root';
    await page.screenshot({ path: `${SHOTS}/ar${name}.png`, fullPage: true });
    log(dir === 'rtl' && lang === 'ar', `${path} renders right to left`, `${dir}/${lang}`);
    log(ARABIC.test(heading), `${path} heading is Arabic`, heading.trim().slice(0, 40));
    if (expected) log(heading.includes(expected), `${path} says ${expected}`, heading.trim().slice(0, 40));
    if (path === '/dashboards/decision-time') {
      const cards = await page.locator('.decision-card').count();
      log(cards > 0, 'the decision-time screen draws a card for the person who decided', `${cards}`);
      const cardText = (await page.locator('.decision-card').first().textContent().catch(() => '')) ?? '';
      log(ARABIC.test(cardText), 'the card reads in Arabic', cardText.replace(/\s+/g, ' ').trim().slice(0, 50));
      const cardDir = await page.locator('.decision-card').first().evaluate((el) => getComputedStyle(el).direction);
      log(cardDir === 'rtl', 'the card lays out right to left', cardDir);
      const fill = await page.locator('.decision-card__fill').first().evaluate((el) => {
        const box = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return { width: Math.round(box.width), height: Math.round(box.height), background: style.backgroundColor, inline: el.getAttribute('style') };
      }).catch(() => null);
      log((fill?.width ?? 0) > 0, 'the meter is drawn, not an empty track', JSON.stringify(fill));
      await page.locator('.decision-card').first().screenshot({ path: `${SHOTS}/ar_decision_card.png` }).catch(() => {});
    }
  }
  }
  // The narrow view, as a normal person sees it: his own department, in Arabic, with the month range.
  // Opt-in while it is being made to work: MODE=narrow runs this pass alone, and the default run stays the
  // five finance screens it has proven.
  if (MODE !== 'finance') {
  const employeeToken = await login('employee@flow.test');
  await call(employeeToken, 'PATCH', '/me', { locale: 'ar' });
  const narrowCtx = await browser.newContext({ viewport: { width: 1360, height: 1000 }, locale: 'ar-EG' });
  const narrow = await narrowCtx.newPage();
  await narrow.goto(`${WEB}/login`);
  await narrow.locator('input[type="email"], input[name="email"], input[autocomplete="username"]').first().fill('employee@flow.test');
  await narrow.locator('input[type="password"]').first().fill(PW);
  await narrow.locator('button[type="submit"]').first().click();
  await narrow.waitForTimeout(2500);
  const employeeMe = await call(employeeToken, 'GET', '/me');
  const employeeId = employeeMe.body?.user?.id ?? employeeMe.body?.id;
  await narrow.evaluate((id) => {
    localStorage.setItem(`flow.onboarding.completed.${id}`, '1');
    localStorage.removeItem(`flow.roleTutorial.pending.${id}`);
  }, employeeId);
  await narrow.reload();
  await narrow.waitForTimeout(2500);
  await narrow.goto(`${WEB}/monitoring`);
  await narrow.locator('.page-header__title').first().waitFor({ state: 'visible', timeout: 6000 }).catch(() => {});
  await narrow.waitForTimeout(800);
  const narrowHeading = (await narrow.locator('.page-header__title').first().textContent().catch(() => '')) ?? '';
  if (!narrowHeading) {
    const shape = await narrow.evaluate(() => ({
      skeleton: document.querySelectorAll('.skeleton-stack').length,
      empty: document.querySelectorAll('.empty-state, [role="alert"]').length,
      text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 400),
    }));
    console.log('DIAG', JSON.stringify(shape));
  }
  log(ARABIC.test(narrowHeading), 'the normal person opens monitoring in Arabic', narrowHeading.trim());
  const scopeLine = (await narrow.locator('.monitoring__note').first().textContent().catch(() => '')) ?? '';
  log(ARABIC.test(scopeLine), 'it says the list is his own department, in Arabic', scopeLine.trim().slice(0, 50));
  const monthSelects = await narrow.locator('.monitoring__months select').count();
  log(monthSelects === 2, 'the month range is there for him too', `${monthSelects}`);
  const monthsDir = await narrow.locator('.monitoring__months').first().evaluate((el) => getComputedStyle(el).direction).catch(() => '');
  log(monthsDir === 'rtl', 'the month range lays out right to left', monthsDir);
  await narrow.screenshot({ path: `${SHOTS}/ar_monitoring_narrow.png`, fullPage: true });
  await narrowCtx.close();
  }
} catch (err) {
  console.log('FAIL run:', String(err?.message ?? err).split('\n')[0]);
} finally {
  await browser?.close().catch(() => {});
  api?.kill('SIGKILL');
  web?.kill('SIGKILL');
  await db.stop().catch(() => {});
}
