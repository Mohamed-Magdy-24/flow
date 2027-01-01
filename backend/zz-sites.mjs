/** Two locations in the running app: what each screen shows per location, and a paper moving between them. */
import { spawn } from 'node:child_process';
import EmbeddedPostgres from 'embedded-postgres';
const { chromium } = await import('playwright-core').catch(() =>
  import(new URL('../web/node_modules/playwright-core/index.mjs', import.meta.url).href));
import { mkdirSync } from 'node:fs';

const PORT = 55444, API = 'http://localhost:4002', WEB = 'http://localhost:5175';
const SHOTS = '/downloads/flow-ui-sites', PW = 'Correct-Horse-Battery-9', CHROME = '/usr/bin/google-chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(SHOTS, { recursive: true });
const db = new EmbeddedPostgres({ databaseDir: '/tmp/flow-sites-pg/data', user: 'flow', password: 'flow-test', port: PORT, persistent: false, onLog: () => {}, onError: () => {} });
await db.initialise(); await db.start();
const url = `postgres://flow:flow-test@localhost:${PORT}/postgres`;
const env = { ...process.env, NODE_ENV: 'development', PORT: '4002', HOST: '127.0.0.1', DATABASE_URL: url,
  JWT_ACCESS_SECRET: 'local-sites-secret-local-sites-12345678', JWT_ACCESS_TTL_SECONDS: '900', REFRESH_TTL_DAYS: '30',
  CORS_ORIGINS: WEB, PAGE_SIZE_DEFAULT: '25', PAGE_SIZE_MAX: '100', ATTACHMENTS_DIR: '/tmp/flow-sites-att',
  ATTACHMENT_MAX_BYTES: '10485760', CHAT_EDIT_MINUTES: '5', CHROME_PATH: CHROME, WEB_URL: WEB, COOKIE_SECURE: 'false',
  SEED_DEMO: 'true', SEED_DEMO_PASSWORD: PW, SEED_EMAIL_DOMAIN: 'flow.test', LOG_LEVEL: 'warn' };
const HERE = new URL('.', import.meta.url).pathname;
const run = (cmd, args) => new Promise((res, rej) => { const p = spawn(cmd, args, { cwd: HERE, env }); let o=''; p.stdout.on('data',d=>o+=d); p.stderr.on('data',d=>o+=d); p.on('exit',c=>c===0?res(o):rej(new Error(`${cmd} ${args.join(' ')} -> ${c}: ${o.slice(-400)}`))); });
const wait = async (u, tries=90) => { for (let i=0;i<tries;i++){ try{ const r=await fetch(u); if(r.status<500) return true; }catch{} await sleep(500);} return false; };
let api, web, browser;
try {
  await run('npx', ['tsx', 'src/infrastructure/db/migrate-cli.ts']);
  await run('npx', ['tsx', 'src/infrastructure/db/seed-cli.ts']);
  api = spawn('npx', ['tsx', 'src/main.ts'], { cwd: HERE, env, stdio: 'ignore' });
  web = spawn('npm', ['run', 'dev', '--', '--port', '5175', '--strictPort'], { cwd: new URL('../web/', import.meta.url).pathname, env: { ...process.env, VITE_API_URL: `${API}/api/v1` }, stdio: 'ignore' });
  if (!(await wait(`${API}/health`)) || !(await wait(WEB))) throw new Error('app did not come up');
  const login = async (email) => { const r = await fetch(`${API}/api/v1/auth/login`, { method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({ email, password: PW }) }); const b = await r.json(); return b.accessToken ?? b.token; };
  const call = async (t, m, p, b) => { const r = await fetch(`${API}/api/v1${p}`, { method:m, headers:{'content-type':'application/json', authorization:`Bearer ${t}`}, body: b===undefined?undefined:JSON.stringify(b) }); return { status:r.status, body: r.status===204?null:await r.json() }; };

  const cfo = await login('cfo@flow.test');
  const sites = await call(cfo, 'GET', '/sites');
  const list = sites.body?.items ?? [];
  console.log('SITES', JSON.stringify(list.map((s) => ({ id: s.id, code: s.code, name: s.nameEn }))));
  const bnf = list.find((s) => s.code === 'BNF'), rnf = list.find((s) => s.code === 'RNF');

  for (const s of [bnf, rnf]) {
    const users = await call(cfo, 'GET', `/users?siteId=${s.id}`);
    const deps = await call(cfo, 'GET', `/departments?siteId=${s.id}`);
    const docs = await call(cfo, 'GET', `/documents?siteId=${s.id}&scope=visible`);
    console.log(`API ${s.code}`, 'users', users.status, (users.body?.items ?? users.body ?? []).length ?? 0,
      'departments', deps.status, (deps.body?.items ?? deps.body ?? []).length ?? 0,
      'documents', docs.status, (docs.body?.items ?? []).length ?? 0);
  }

  // A paper raised in BNF, sent to RNF, received there: the move between locations, end to end.
  const employee = await login('employee@flow.test');
  const made = await call(employee, 'POST', '/documents', { typeCode: 'CDV', siteId: bnf.id, summary: 'ورقة تنتقل بين موقعين', amount: '90.00', currency: 'EGP', payload: { payee: 'Delta', paymentMethod: 'cash', purpose: 'site move' } });
  console.log('CREATE', made.status, made.body?.id ?? JSON.stringify(made.body).slice(0, 200));
  const docId = made.body?.id;
  if (docId) {
    const detail = await call(employee, 'GET', `/documents/${docId}`);
    await call(employee, 'POST', `/documents/${docId}/submit`, { version: detail.body?.version });
    const targets = await call(cfo, 'GET', `/tracking/documents/${docId}/movement-targets`);
    console.log('TARGETS', targets.status, JSON.stringify((targets.body?.items ?? targets.body ?? []).slice?.(0, 6)));
    const sent = await call(cfo, 'POST', `/tracking/documents/${docId}/movements`, { toSiteId: rnf.id, note: 'site pass' });
    console.log('SEND', sent.status, JSON.stringify(sent.body).slice(0, 200));
    const moves = await call(cfo, 'GET', `/tracking/documents/${docId}/movements`);
    console.log('MOVEMENTS', moves.status, JSON.stringify(moves.body).slice(0, 400));
  }

  browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox','--disable-gpu','--proxy-server=direct://','--proxy-bypass-list=*'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 }, locale: 'en-GB' });
  const page = await ctx.newPage();
  await page.goto(`${WEB}/login`);
  await page.locator('input[type="email"], input[name="email"], input[autocomplete="username"]').first().fill('cfo@flow.test');
  await page.locator('input[type="password"]').first().fill(PW);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForTimeout(2500);
  const me = await call(cfo, 'GET', '/me');
  const userId = me.body?.user?.id ?? me.body?.id;
  await page.evaluate((id) => { localStorage.setItem(`flow.onboarding.completed.${id}`, '1'); localStorage.setItem(`flow.roleTutorial.done.${id}`, '1'); }, userId);
  await page.reload(); await page.waitForTimeout(2000);

  const pickSite = async (code) => {
    const sel = page.locator('select[aria-label="Factory"], select[aria-label="Location"], header select').first();
    const opts = await sel.locator('option').evaluateAll((os) => os.map((o) => ({ v: o.value, t: o.textContent })));
    const target = opts.find((o) => (o.t ?? '').includes(code));
    if (!target) return false;
    await sel.selectOption(target.v); await page.waitForTimeout(1200); return true;
  };
  for (const [code, screen, file] of [['BNF','/settings/users','users-bnf'],['RNF','/settings/users','users-rnf'],['BNF','/documents/all','papers-bnf'],['RNF','/documents/all','papers-rnf'],['BNF','/settings/locations','locations']]) {
    await page.goto(`${WEB}${screen}`); await page.waitForTimeout(1500);
    if (screen !== '/settings/locations') await pickSite(code);
    const rows = await page.locator('tbody tr, .card, [role="row"]').count();
    console.log(`SCREEN ${code} ${screen} blocks=${rows}`);
    await page.screenshot({ path: `${SHOTS}/${file}.png`, fullPage: false });
  }
  console.log('DONE');
} finally {
  await browser?.close().catch(() => {});
  api?.kill('SIGKILL'); web?.kill('SIGKILL'); await db.stop().catch(() => {});
}
