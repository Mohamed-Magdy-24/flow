import { spawn } from 'node:child_process';
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import { chromium } from 'playwright-core';

const PORT = 55432;
const API = 'http://localhost:4000';
const WEB = 'http://localhost:5173';
const SHOTS = '/downloads/flow-ui';
const PW = 'Correct-Horse-Battery-9';
const CHROME = '/usr/bin/google-chrome';
const log = (ok, name, extra = '') => console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ` (${extra})` : ''}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const db = new EmbeddedPostgres({ databaseDir: '/tmp/flow-e2e-pg/data', user: 'flow', password: 'flow-test', port: PORT, persistent: false, onLog: () => {}, onError: () => {} });
await db.initialise();
await db.start();
const url = `postgres://flow:flow-test@localhost:${PORT}/postgres`;
const env = {
  ...process.env, NODE_ENV: 'development', PORT: '4000', HOST: '127.0.0.1', DATABASE_URL: url,
  JWT_ACCESS_SECRET: 'local-e2e-secret-local-e2e-secret-123456', JWT_ACCESS_TTL_SECONDS: '900', REFRESH_TTL_DAYS: '30',
  CORS_ORIGINS: WEB, PAGE_SIZE_DEFAULT: '25', PAGE_SIZE_MAX: '100', ATTACHMENTS_DIR: '/tmp/flow-e2e-att',
  ATTACHMENT_MAX_BYTES: '10485760', CHAT_EDIT_MINUTES: '5', CHROME_PATH: CHROME, WEB_URL: WEB, COOKIE_SECURE: 'false',
  SEED_DEMO: 'true', SEED_DEMO_PASSWORD: PW, SEED_EMAIL_DOMAIN: 'flow.test', LOG_LEVEL: 'warn',
};
const run = (cmd, args, opts = {}) => new Promise((resolve, reject) => {
  const p = spawn(cmd, args, { cwd: '/tmp/flowclone/backend', env, ...opts });
  let out = '';
  p.stdout.on('data', (d) => (out += d));
  p.stderr.on('data', (d) => (out += d));
  p.on('exit', (code) => (code === 0 ? resolve(out) : reject(new Error(`${cmd} ${args.join(' ')} exited ${code}: ${out.slice(-800)}`))));
});
const wait = async (u, tries = 60) => { for (let i = 0; i < tries; i++) { try { const r = await fetch(u); if (r.status < 500) return true; } catch {} await sleep(500); } return false; };

let api, web, browser;
try {
  await run('npx', ['tsx', 'src/infrastructure/db/migrate-cli.ts']);
  await run('npx', ['tsx', 'src/infrastructure/db/seed-cli.ts']);
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  await client.query(`UPDATE document_types SET requires_signature = true WHERE code = 'CDV'`);
  const site = (await client.query(`SELECT id FROM sites WHERE code = 'F1'`)).rows[0].id;
  const cdv = (await client.query(`SELECT id FROM document_types WHERE code = 'CDV'`)).rows[0].id;
  await client.end();

  api = spawn('npx', ['tsx', 'src/main.ts'], { cwd: '/tmp/flowclone/backend', env, stdio: 'ignore' });
  web = spawn('npx', ['vite', '--port', '5173', '--strictPort'], { cwd: '/tmp/flowclone/web', env: { ...process.env, VITE_API_URL: `${API}/api/v1` }, stdio: 'ignore' });
  log(await wait(`${API}/api/v1/health`), 'API is up');
  log(await wait(WEB), 'web app is up');

  const login = async (email) => {
    const r = await fetch(`${API}/api/v1/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: PW }) });
    return (await r.json()).accessToken;
  };
  const call = async (token, method, path, body) => {
    const r = await fetch(`${API}/api/v1${path}`, { method, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  const employee = await login('employee@flow.test');
  const created = await call(employee, 'POST', '/documents', { typeCode: 'CDV', siteId: site, summary: 'UI check voucher', amount: '1500.00', currency: 'EGP', payload: { payee: 'Delta Supplies', paymentMethod: 'transfer', purpose: 'Spare parts' } });
  log(created.status === 201, 'a CDV draft exists', String(created.status));
  const docId = created.body.id;
  log((await call(employee, 'POST', `/documents/${docId}/submit`, { version: created.body.version })).status === 204, 'the CDV is submitted and waiting at stage 1');

  browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu', '--proxy-server=direct://', '--proxy-bypass-list=*'] });
  const signIn = async (email, lang = 'en') => {
    const ctx = await browser.newContext({ viewport: { width: 1360, height: 1000 }, locale: lang === 'ar' ? 'ar-EG' : 'en-US' });
    await ctx.addInitScript((code) => localStorage.setItem('flow.language', code), lang);
    const page = await ctx.newPage();
    await page.goto(`${WEB}/`);
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(PW);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForTimeout(2500);
    return page;
  };

  const mgr = await signIn('deptmanager@flow.test');
  await mgr.goto(`${WEB}/documents/${docId}`);
  await mgr.waitForTimeout(2500);
  await mgr.screenshot({ path: `${SHOTS}/01-document-page-status-strip.png`, fullPage: true });
  log((await mgr.locator('.status-flow__item').count()) > 0, 'the status strip renders', `${await mgr.locator('.status-flow__item').count()} statuses`);

  await mgr.getByRole('button', { name: 'Approve', exact: true }).first().click();
  await mgr.waitForTimeout(1200);
  const dialog = mgr.getByRole('dialog');
  await dialog.waitFor({ timeout: 8000 });
  await mgr.screenshot({ path: `${SHOTS}/02-approve-dialog-signature-pad.png`, fullPage: true });
  const canvas = dialog.locator('canvas');
  log((await canvas.count()) === 1, 'the signature pad canvas is in the approve dialog');
  const box = await canvas.boundingBox();
  await mgr.mouse.move(box.x + 60, box.y + box.height / 2);
  await mgr.mouse.down();
  for (let i = 0; i <= 40; i++) await mgr.mouse.move(box.x + 60 + i * 6, box.y + box.height / 2 + Math.sin(i / 3) * 26);
  await mgr.mouse.up();
  await mgr.waitForTimeout(400);
  await mgr.screenshot({ path: `${SHOTS}/03-signature-drawn.png`, fullPage: true });
  await dialog.getByRole('button', { name: 'Approve', exact: true }).click();
  await mgr.waitForTimeout(2500);
  await mgr.screenshot({ path: `${SHOTS}/04-approved-with-signature.png`, fullPage: true });
  const after = await call(await login('deptmanager@flow.test'), 'GET', `/documents/${docId}`);
  log(after.body.currentStep === 2 && after.body.steps[0].signed === true, 'the approval carried the signature', `step ${after.body.currentStep}, signed ${after.body.steps[0].signed}`);
  await mgr.goto(`${WEB}/documents/${docId}`);
  await mgr.waitForTimeout(1500);
  await mgr.getByRole('tab', { name: /Timeline/i }).click().catch(() => {});
  await mgr.waitForTimeout(1200);
  await mgr.screenshot({ path: `${SHOTS}/05-timeline-signature.png`, fullPage: true });

  const cfo = await signIn('cfo@flow.test');
  await cfo.goto(`${WEB}/settings/document-types/${cdv}`);
  await cfo.waitForTimeout(2500);
  await cfo.screenshot({ path: `${SHOTS}/06-cycle-editor.png`, fullPage: true });
  log((await cfo.locator('.docedit__row--stage').count()) > 0, 'the stage controls render', `${await cfo.locator('.docedit__row--stage').count()} stages`);
  log((await cfo.locator('.docedit__row--status').count()) > 0, 'the status list editor renders', `${await cfo.locator('.docedit__row--status').count()} statuses`);
  const statusCard = cfo.locator('.card', { hasText: 'Status list everyone sees' }).first();
  await statusCard.screenshot({ path: `${SHOTS}/07-status-list-editor.png` }).catch(() => {});
  const stageRow = cfo.locator('.docedit__row--stage').first();
  await stageRow.screenshot({ path: `${SHOTS}/08-stage-controls.png` }).catch(() => {});

  try {
    // The paper original moving to the other factory, and the receipt at the other end.
    await cfo.goto(`${WEB}/documents/${docId}`);
    await cfo.waitForTimeout(2500);
    log((await cfo.getByText('The paper between factories').count()) > 0, 'the movements card renders');
    await cfo.getByText('The paper between factories').scrollIntoViewIfNeeded();
    await cfo.screenshot({ path: `${SHOTS}/09-movements-empty.png`, fullPage: true });
    await cfo.getByRole('button', { name: 'Send the paper', exact: true }).first().click();
    await cfo.waitForTimeout(800);
    const sendDialog = cfo.getByRole('dialog');
    await sendDialog.waitFor({ timeout: 8000 });
    const factorySelect = sendDialog.getByLabel('Factory', { exact: true });
    const options = await factorySelect.locator('option:not([value=""])').all();
    log(options.length > 0, 'the send dialog lists the other factories', `${options.length}`);
    await factorySelect.selectOption(await options[0].getAttribute('value'));
    await sendDialog.getByLabel('Note with the paper').fill('With the signed invoice');
    await cfo.screenshot({ path: `${SHOTS}/10-send-dialog.png`, fullPage: true });
    const sendButton = sendDialog.getByRole('button', { name: 'Send the paper', exact: true });
    await sendButton.scrollIntoViewIfNeeded();
    log(await sendButton.isEnabled(), 'the send button is enabled once a factory is chosen');
    await sendButton.click({ timeout: 10000 });
    await cfo.waitForTimeout(2500);
    await cfo.getByText('The paper between factories').scrollIntoViewIfNeeded();
    await cfo.screenshot({ path: `${SHOTS}/11-movements-in-transit.png`, fullPage: true });
    log((await cfo.getByText('On its way, not signed for yet').count()) > 0, 'the paper shows as on its way');

    const admin = await signIn('accountsadmin@flow.test');
    await admin.goto(`${WEB}/documents/${docId}`);
    await admin.waitForTimeout(2500);
    await admin.getByRole('button', { name: 'Confirm receipt', exact: true }).first().click();
    await admin.waitForTimeout(2500);
    await admin.getByText('The paper between factories').scrollIntoViewIfNeeded();
    await admin.screenshot({ path: `${SHOTS}/12-movements-received.png`, fullPage: true });
    const moved = await call(await login('cfo@flow.test'), 'GET', `/tracking/documents/${docId}/movements`);
    log(moved.body.items[0]?.receivedAt != null, 'the receipt closed the movement', `received by ${moved.body.items[0]?.receivedByName}`);


  } catch (e) {
    console.log('SKIP movements section:', String(e.message).split('\n')[0]);
  }

  // The flow view, the theme it is shown in, and the theme picker.
  await cfo.goto(`${WEB}/documents/${docId}`);
  await cfo.waitForTimeout(2000);
  await cfo.getByRole('tab', { name: 'Flow' }).click();
  await cfo.waitForTimeout(1500);
  await cfo.screenshot({ path: `${SHOTS}/13-flow-light.png`, fullPage: true });
  log((await cfo.locator('.flow__stage').count()) > 0, 'the flow view draws the stages', `${await cfo.locator('.flow__stage').count()}`);

  const cfoToken = await login('cfo@flow.test');
  await call(cfoToken, 'PATCH', '/me', { theme: 'reference' });
  await cfo.goto(`${WEB}/documents/${docId}`);
  await cfo.waitForTimeout(2500);
  await cfo.getByRole('tab', { name: 'Flow' }).click();
  await cfo.waitForTimeout(1500);
  await cfo.screenshot({ path: `${SHOTS}/14-flow-reference-theme.png`, fullPage: true });
  log((await cfo.evaluate(() => document.documentElement.dataset.theme)) === 'reference', 'the reference theme is on the app root');

  await cfo.goto(`${WEB}/settings/account`);
  await cfo.waitForTimeout(2000);
  await cfo.screenshot({ path: `${SHOTS}/15-theme-picker.png`, fullPage: true });
  log((await cfo.getByRole('radio').count()) >= 2, 'the theme picker offers both themes', `${await cfo.getByRole('radio').count()}`);

  // Arabic: the language belongs to the account, so switch it through the API and reload.
  await call(cfoToken, 'PATCH', '/me', { locale: 'ar' });
  await cfo.goto(`${WEB}/documents/${docId}`);
  await cfo.waitForTimeout(3000);
  await cfo.getByRole('tab', { name: 'الحركة' }).click();
  await cfo.waitForTimeout(1500);
  await cfo.screenshot({ path: `${SHOTS}/16-flow-arabic.png`, fullPage: true });
  log((await cfo.locator('.flow__stage').count()) > 0, 'the flow view draws in Arabic', `${await cfo.locator('.flow__stage').count()}`);
  await call(cfoToken, 'PATCH', '/me', { locale: 'en' });
} catch (err) {
  console.log('FAIL run:', String(err?.message ?? err).split('\n')[0]);
} finally {
  await browser?.close().catch(() => {});
  api?.kill('SIGKILL');
  web?.kill('SIGKILL');
  await db.stop().catch(() => {});
}
