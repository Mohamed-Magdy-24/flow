// Manual UI check: a new account registers, the finance manager grants it document types and a factory by clicking
// "Set access" and "Save", then the account signs in and saves a draft document.
// Needs: playwright-core (npm i --no-save playwright-core in a scratch folder; run this file from there),
// the API and web app running (WEB_URL, default http://localhost:5100; the web build points at the API), a Chromium binary (CHROME_PATH),
// and the demo seed (finance@flow.demo). Set FINANCE_PASSWORD in the environment; nothing is written to disk.
import { chromium } from 'playwright-core';

const WEB = process.env.WEB_URL ?? 'http://localhost:5100';
const FINANCE_PASSWORD = process.env.FINANCE_PASSWORD;
const NEW_PASSWORD = process.env.NEW_USER_PASSWORD ?? 'Correct-Horse-Battery-9';
const CHROME_PATH = process.env.CHROME_PATH ?? '/usr/bin/chromium';
const SHOTS = process.env.SHOTS_DIR ?? null;
if (!FINANCE_PASSWORD) throw new Error('FINANCE_PASSWORD is not set');

const stamp = Date.now().toString(36);
const newEmail = `e2e-${stamp}@flow.test`;
const newName = `E2E Newcomer ${stamp}`;
const summary = `E2E draft ${stamp}`;
const results = [];
const step = (name, ok, extra = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ` (${extra})` : ''}`);
};

const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true, args: ['--no-sandbox', '--disable-gpu', '--proxy-server=direct://', '--proxy-bypass-list=*'] });
const newContext = async () => {
  const c = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-US' });
  await c.addInitScript(() => localStorage.setItem('flow.language', 'en'));
  return c;
};
const shot = (page, name) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }).catch(() => {}) : null);

// Fill every empty required field the chosen document type asks for (amount, payee, purpose, payment method).
async function fillRequired(page) {
  const fields = page.locator('form input[required], form textarea[required], form select[required]');
  for (let pass = 0; pass < 2; pass++) {
    const count = await fields.count();
    for (let i = 0; i < count; i++) {
      const el = fields.nth(i);
      const { tag, type, inputmode, empty } = await el.evaluate((n) => ({
        tag: n.tagName, type: n.type, inputmode: n.getAttribute('inputmode'),
        empty: n.tagName === 'SELECT' ? !n.value : !n.value.trim(),
      }));
      if (!empty) continue;
      if (tag === 'SELECT') {
        const v = await el.locator('option:not([value=""])').first().getAttribute('value');
        if (v) await el.selectOption(v);
      } else {
        await el.fill(type === 'number' || inputmode === 'decimal' ? '1500' : 'E2E');
      }
    }
  }
}

try {
  // 1. A new account registers through the sign-up form (no permissions yet)
  const ctxNew = await newContext();
  const pNew = await ctxNew.newPage();
  await pNew.goto(`${WEB}/`);
  await pNew.getByRole('button', { name: 'New here? Create an account' }).click();
  await pNew.getByLabel('Full name').fill(newName);
  await pNew.getByLabel('Email', { exact: true }).fill(newEmail);
  await pNew.getByLabel('Password', { exact: true }).fill(NEW_PASSWORD);
  await pNew.getByLabel('Confirm password').fill(NEW_PASSWORD);
  const deptOptions = await pNew.getByLabel('Department').locator('option:not([value=""])').all();
  await pNew.getByLabel('Department').selectOption(await deptOptions[0].getAttribute('value'));
  await pNew.getByLabel('Position').fill('Clerk');
  await pNew.getByRole('button', { name: 'Create account' }).click();
  await pNew.getByText('Your account has no permissions yet').waitFor({ timeout: 15000 }).catch(() => {});
  step('new account registers and sees the no-permissions screen', (await pNew.getByText('Your account has no permissions yet').count()) > 0);
  await shot(pNew, '01-registered');
  await ctxNew.close();

  // 2. Finance manager signs in and grants access by clicking
  const ctxFin = await newContext();
  const pFin = await ctxFin.newPage();
  await pFin.goto(`${WEB}/`);
  await pFin.getByLabel('Email', { exact: true }).fill('finance@flow.demo');
  await pFin.getByLabel('Password', { exact: true }).fill(FINANCE_PASSWORD);
  await pFin.getByRole('button', { name: 'Sign in' }).click();
  await pFin.waitForTimeout(1500);
  await pFin.goto(`${WEB}/settings/access`);
  const row = pFin.getByRole('row').filter({ hasText: newName });
  await row.waitFor({ timeout: 15000 });
  step('finance manager sees the new account as "No permissions"', (await row.getByText('No permissions').count()) > 0);
  await row.getByRole('button', { name: 'Set access' }).click();
  const dialog = pFin.getByRole('dialog');
  await dialog.waitFor({ timeout: 8000 });
  const typeBoxes = dialog.locator('label:has(input[type=checkbox])').filter({ hasNotText: '·' });
  const siteBoxes = dialog.locator('label:has(input[type=checkbox])').filter({ hasText: '·' });
  step('access dialog offers document types and factories', (await typeBoxes.count()) > 0 && (await siteBoxes.count()) > 0);
  await typeBoxes.first().locator('input[type=checkbox]').check();
  await siteBoxes.first().locator('input[type=checkbox]').check();
  await shot(pFin, '02-access-dialog-ticked');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await dialog.waitFor({ state: 'hidden', timeout: 8000 }).catch(() => {});
  step('finance manager saves the grant', (await pFin.getByText('Access saved').count()) > 0 || (await dialog.count()) === 0);
  await shot(pFin, '03-access-saved');
  await ctxFin.close();

  // 3. The new account signs in and creates a draft in the granted type and factory
  const ctxUser = await newContext();
  const pUser = await ctxUser.newPage();
  await pUser.goto(`${WEB}/`);
  await pUser.getByLabel('Email', { exact: true }).fill(newEmail);
  await pUser.getByLabel('Password', { exact: true }).fill(NEW_PASSWORD);
  await pUser.getByRole('button', { name: 'Sign in' }).click();
  await pUser.waitForTimeout(2000);
  await pUser.goto(`${WEB}/documents/new`);
  // The buttons appear only after a document type is chosen, so wait for the type list and check it is not empty (the grant).
  const typeSelect = pUser.getByLabel('Document type', { exact: true });
  const typesShown = await typeSelect.waitFor({ state: 'visible', timeout: 30000 }).then(() => true, () => false);
  const typeCount = typesShown ? await typeSelect.locator('option:not([value=""])').count() : 0;
  step('new account sees its granted document types on the form', typeCount > 0, `${typeCount} types`);
  if (typeCount === 0) throw new Error('no document types after the grant');
  await typeSelect.selectOption(await typeSelect.locator('option:not([value=""])').first().getAttribute('value'));
  await pUser.getByRole('button', { name: 'Save draft' }).first().waitFor({ state: 'visible', timeout: 15000 });
  const factorySelect = pUser.getByLabel('Factory', { exact: true });
  await factorySelect.selectOption(await factorySelect.locator('option:not([value=""])').first().getAttribute('value'));
  await pUser.getByLabel('Summary', { exact: true }).fill(summary);
  await fillRequired(pUser);
  await shot(pUser, '04-doc-form');
  await pUser.getByRole('button', { name: 'Save draft' }).click();
  await pUser.waitForURL(/\/documents\/(?!new)[^/]+/, { timeout: 15000 }).catch(() => {});
  const docPath = new URL(pUser.url()).pathname;
  const created = /^\/documents\/(?!new)[^/]+/.test(docPath);
  step('new account creates a draft document', created);
  if (created) {
    await pUser.goto(`${WEB}${docPath}`);
    await pUser.getByText(summary).first().waitFor({ timeout: 15000 }).catch(() => {});
    step('draft detail shows the summary', (await pUser.getByText(summary).count()) > 0);
    await shot(pUser, '05-draft-detail');
  }
  await ctxUser.close();
} catch (err) {
  step('script ran to the end', false, String(err?.message ?? err).split('\n')[0]);
} finally {
  await browser.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`SUMMARY ${results.length - failed}/${results.length} passed`);
  process.exitCode = failed ? 1 : 0;
}
