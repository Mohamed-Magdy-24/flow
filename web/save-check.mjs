import { chromium } from 'playwright-core';
const WEB = 'http://localhost:5173';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--proxy-server=direct://', '--proxy-bypass-list=*'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
await page.goto(WEB + '/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(2000);
await page.locator('input[type=email]').first().fill('admin@flow.test');
await page.locator('input[type=password]').first().fill('Correct-Horse-Battery-9');
await page.locator('button[type=submit]').first().click();
await page.waitForTimeout(3000);
await page.goto(WEB + '/settings/cycles', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(2500);
const skip = page.locator('button:has-text("Skip for now")').first();
if (await skip.count()) { await skip.click(); await page.waitForTimeout(1200); }
await page.waitForTimeout(1500);
const btnBefore = await page.locator('button:has-text("Save canvas"), button:has-text("Saved")').first().innerText();
console.log('save button before:', JSON.stringify(btnBefore));
const node = page.locator('text=Stage One').first();
const box = await node.boundingBox();
if (!box) { console.log('node not found'); await browser.close(); process.exit(0); }
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.mouse.down();
await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 50, { steps: 12 });
await page.mouse.up();
await page.waitForTimeout(1200);
const btnAfter = await page.locator('button:has-text("Save canvas"), button:has-text("Saved")').first().innerText();
console.log('save button after drag:', JSON.stringify(btnAfter));
const save = page.locator('button:has-text("Save canvas")').first();
if (await save.count()) {
  await save.click();
  await page.waitForTimeout(2500);
  const body = await page.locator('body').innerText();
  const line = body.split('\n').find((l) => /Draft saved|Canvas saved/i.test(l));
  console.log('toast line:', JSON.stringify(line ?? '(none)'));
  const versions = await page.locator('.cycles_versions').first().innerText();
  console.log('versions:', JSON.stringify(versions.slice(0, 120)));
}
await browser.close();
