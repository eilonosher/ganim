// E2E tests for manager settings safety, onboarding/first login UX, DEV marker, setup checklist, and teacher joined status.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const { chromium, devices } = require('playwright-core');

const ROOT = path.join(__dirname, '..');
const PORT = 6300 + Math.floor(Math.random() * 200);
const BASE = `http://127.0.0.1:${PORT}/`;
const CHROME = process.env.CHROME || ['/home/ubuntu/.local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const uniq = Math.random().toString(36).slice(2, 8);
let server, browser;
const errors = [];

before(async () => {
  server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '--directory', ROOT], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch {} await sleep(100); }
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
});
after(async () => { await browser?.close(); server?.kill(); });

async function phone(url = BASE, opts = {}) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', ...opts });
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(url);
  return Object.assign(p, { ctx });
}
const screenIs = (p, s) => p.waitForFunction(s => document.body.dataset.screen === s, s, { timeout: 20000 });
const sheetOpen = p => p.waitForSelector('.sheet', { timeout: 10000 });
const sheetGone = p => p.waitForFunction(() => !document.querySelector('.sheet'), null, { timeout: 10000 });
const press = (p, sel) => p.locator(sel).evaluate(el => el.click());

let M, oid1, managerInvite, viewerInvite;

test('DEV banner appears on every screen in DEV/emulator, never in demo or PROD', async () => {
  M = await phone();
  await screenIs(M, 'welcome');
  await M.waitForSelector('#devBanner');
  assert.equal(await M.textContent('#devBanner'), 'סביבת בדיקות — לא נתוני אמת');
  const overflow = await M.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 1, `no horizontal overflow with DEV banner (got ${overflow})`);

  // PROD check: env-config reports isProd:true for PROD hosts and syncEnvBanner refuses to render on isProd:true
  const prodSafe = await M.evaluate(async () => {
    const mod = await import('./env-config.js');
    const prodEnv = mod.resolveEnv('ganim-app.web.app');
    const existing = document.querySelector('#devBanner');
    existing?.remove();
    document.body.classList.remove('is-dev');
    syncEnvBanner({ isProd: true });
    const createdOnProd = !!document.querySelector('#devBanner');
    syncEnvBanner({ isProd: false });
    return { prodIsProd: prodEnv.isProd, createdOnProd, restored: !!document.querySelector('#devBanner') };
  });
  assert.equal(prodSafe.prodIsProd, true);
  assert.equal(prodSafe.createdOnProd, false, 'DEV banner must never render on PROD');
  assert.equal(prodSafe.restored, true);

  // Teacher code sheet shows persistent inline error for incomplete and wrong code
  await M.tap('#asT');
  await sheetOpen(M);
  await M.fill('#paste', 'abc');
  await M.tap('#pasteOk');
  await M.waitForSelector('#pasteErr:not([hidden])');
  assert.ok((await M.textContent('#pasteErr')).includes('8 אותיות ומספרים'));
  await M.fill('#paste', 'zzzz-zzzz');
  assert.equal(await M.locator('#pasteErr').isHidden(), true, 'inline error clears on edit');
  await M.tap('#pasteOk');
  await M.waitForSelector('#pasteErr:not([hidden])');
  assert.equal(await M.textContent('#pasteErr'), 'הקוד לא נמצא, בדקו ונסו שוב');
  await M.tap('#pasteNo');
  await sheetGone(M);
});

test('first login: persistent field errors, show-password toggle, setup checklist, and teacher joined status', async () => {
  await M.tap('#asM');
  await screenIs(M, 'login');
  assert.equal(await M.textContent('#devBanner'), 'סביבת בדיקות — לא נתוני אמת');

  // Show-password toggle + 44px touch target
  assert.equal(await M.getAttribute('#pw', 'type'), 'password');
  const togBox = await M.locator('#pwTog').boundingBox();
  assert.ok(togBox.width >= 44 && togBox.height >= 44, 'show-password toggle >= 44px');
  await M.tap('#pwTog');
  assert.equal(await M.getAttribute('#pw', 'type'), 'text');
  assert.equal(await M.getAttribute('#pwTog', 'aria-pressed'), 'true');
  await M.tap('#pwTog');
  assert.equal(await M.getAttribute('#pw', 'type'), 'password');

  // Persistent inline error stays visible even after toast hides (wait 3s > 2.6s)
  await M.tap('#mode'); // switch to הרשמה
  await M.fill('#em', 'not-an-email');
  await M.fill('#pw', 'secret123');
  await M.tap('#go');
  await M.waitForSelector('#loginErr:not([hidden])');
  await sleep(3000);
  assert.equal(await M.locator('#toast').isHidden(), true, 'toast already vanished');
  assert.equal(await M.locator('#loginErr').isVisible(), true, 'inline error remains visible after toast vanishes');
  assert.ok((await M.textContent('#loginErr')).includes('המייל לא תקין'));

  // Typing clears inline error and allows sign-up
  await M.fill('#em', `mgr-ux-${uniq}@example.com`);
  assert.equal(await M.locator('#loginErr').isHidden(), true);
  await M.tap('#go');
  await screenIs(M, 'orgs');

  // Orgs code card also shows persistent inline error
  await M.fill('#code', '123');
  await M.tap('#codeOk');
  await M.waitForSelector('#codeErr:not([hidden])');
  assert.ok((await M.textContent('#codeErr')).includes('הקוד לא שלם'));

  // Setup checklist on new facility
  await M.tap('#new');
  await screenIs(M, 'setup');
  await M.waitForSelector('#setupChecklist');
  assert.ok((await M.textContent('#setupChecklist')).includes('0/3'));
  await M.fill('#gan', 'מעון האלון');
  assert.ok((await M.textContent('#setupChecklist')).includes('1/3'));
  await M.fill('#teachers', 'רינה'); await M.tap('#tAdd');
  await M.fill('#teachers', 'דנה'); await M.tap('#tAdd');
  assert.ok((await M.textContent('#setupChecklist')).includes('2/3'));
  await M.fill('#phone', '050-1234567');
  assert.ok((await M.textContent('#setupChecklist')).includes('3/3'));

  await press(M, '#save');
  await M.waitForSelector('#tcodes [data-tjoined="רינה"]');
  assert.equal(await M.textContent('[data-tjoined="רינה"]'), 'טרם הצטרפה');
  assert.equal(await M.textContent('[data-tjoined="דנה"]'), 'טרם הצטרפה');
  assert.ok((await M.textContent('#setupChecklist')).includes('0/2 הצטרפו'));

  // Delete touch target in #tcodes is >= 44px
  const delBox = await M.locator('#tcodes [data-tx]').first().boundingBox();
  assert.ok(delBox.width >= 44 && delBox.height >= 44, 'teacher delete button >= 44px');

  // Teacher codes are masked by default and revealed deliberately on tap
  assert.equal((await M.textContent('[data-tcode="רינה"]')).trim(), '••••-••••', 'teacher code masked by default');
  assert.equal((await M.textContent('[data-tcode="דנה"]')).trim(), '••••-••••', 'teacher code masked by default');
  await M.locator('[data-tcode="רינה"] + [data-trev]').tap();
  const rinaCodeShown = (await M.textContent('[data-tcode="רינה"]')).trim();
  assert.match(rinaCodeShown, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/, 'teacher code revealed on tap');
  const rinaCode = rinaCodeShown.toLowerCase().replace(/[^a-z0-9]/g, '');
  await M.locator('[data-tcode="רינה"] + [data-trev]').tap();
  assert.equal((await M.textContent('[data-tcode="רינה"]')).trim(), '••••-••••', 'teacher code re-masked on second tap');

  // Teacher רינה joins with her personal code
  oid1 = await M.evaluate(() => oid);
  managerInvite = await M.evaluate(() => fb.getKeys(oid).then(k => inviteLink(k.mk, 'm')));
  viewerInvite = await M.evaluate(() => fb.getKeys(oid).then(k => inviteLink(k.vk, 'v')));

  const T = await phone(BASE + '#j=' + oid1 + '.' + rinaCode);
  await screenIs(T, 'home');
  await T.waitForSelector('#devBanner');
  await T.ctx.close();

  // Manager refreshes settings and sees רינה = הצטרפה, דנה = טרם הצטרפה, checklist ready
  await M.tap('[data-tab="dash"]');
  await screenIs(M, 'dash');
  await M.tap('[data-tab="setup"]');
  await screenIs(M, 'setup');
  await M.waitForSelector('[data-tjoined="רינה"].on');
  assert.equal(await M.textContent('[data-tjoined="רינה"]'), 'הצטרפה');
  assert.equal(await M.textContent('[data-tjoined="דנה"]'), 'טרם הצטרפה');
  assert.ok((await M.textContent('#setupChecklist')).includes('המעון מוכן לטיולים'));
});

test('manager settings: unsaved edits warn on tab switch; removing saved teacher chip warns about code revocation', async () => {
  // Active tab tap does NOT wipe unsaved edits
  await M.fill('#gan', 'מעון האלון החדש');
  await M.tap('[data-tab="setup"]');
  assert.equal(await M.inputValue('#gan'), 'מעון האלון החדש');

  // Switching tab with unsaved edits prompts confirmation; cancelling keeps edits
  await M.tap('[data-tab="dash"]');
  await sheetOpen(M);
  assert.ok((await M.textContent('.sheet')).includes('יש שינויים שלא נשמרו'));
  await M.tap('#sheetNo');
  await sheetGone(M);
  assert.equal(await M.evaluate(() => document.body.dataset.screen), 'setup');
  assert.equal(await M.inputValue('#gan'), 'מעון האלון החדש');

  // Removing an unsaved newly-added teacher chip needs NO revocation warning
  await M.fill('#teachers', 'יעל'); await M.tap('#tAdd');
  await press(M, '#chips [aria-label="הסרת יעל"]');
  assert.equal(await M.locator('.sheet').count(), 0, 'unsaved teacher chip removed without modal');

  // Removing a saved teacher chip warns that her personal code will stop working
  await press(M, '#chips [aria-label="הסרת דנה"]');
  await sheetOpen(M);
  assert.ok((await M.textContent('.sheet')).includes('הקוד האישי שלה יפסיק לעבוד'));
  await M.tap('#sheetNo');
  await sheetGone(M);
  assert.equal(await M.locator('#chips [aria-label="הסרת דנה"]').count(), 1, 'cancelling keeps teacher chip');

  await press(M, '#chips [aria-label="הסרת דנה"]');
  await sheetOpen(M);
  await M.tap('#sheetOk');
  await sheetGone(M);
  assert.equal(await M.locator('#chips [aria-label="הסרת דנה"]').count(), 0);
  await M.waitForSelector('#chipWarn:not([hidden])');
  assert.ok((await M.textContent('#chipWarn')).includes('דנה'));

  // Confirming discard on tab switch leaves setup without saving
  await M.tap('[data-tab="dash"]');
  await sheetOpen(M);
  await M.tap('#sheetOk');
  await sheetGone(M);
  await screenIs(M, 'dash');

  // Returning to setup shows original saved values
  await M.tap('[data-tab="setup"]');
  await screenIs(M, 'setup');
  assert.equal(await M.inputValue('#gan'), 'מעון האלון');
  assert.equal(await M.locator('#chips [aria-label="הסרת דנה"]').count(), 1);
});

test('invited users land on הרשמה and back arrow preserves pending invite', async () => {
  // Manager invite (#m=)
  const M2 = await phone(managerInvite);
  await screenIs(M2, 'login');
  assert.equal(await M2.textContent('#go'), 'הרשמה', 'invited manager lands on signup');
  assert.ok((await M2.textContent('.body')).includes('קיבלת הזמנה לנהל מעון'));

  // Back arrow returns to welcome WITHOUT deleting pendingM
  await M2.tap('#notM');
  await screenIs(M2, 'welcome');
  assert.ok(await M2.evaluate(() => !!store.get('pendingM')), 'pendingM preserved after back arrow');

  // Returning to login still shows invite banner and lands on הרשמה, and signup joins automatically
  await M2.tap('#asM');
  await screenIs(M2, 'login');
  assert.equal(await M2.textContent('#go'), 'הרשמה');
  assert.ok((await M2.textContent('.body')).includes('קיבלת הזמנה לנהל מעון'));
  await M2.fill('#em', `mgr2-ux-${uniq}@example.com`);
  await M2.fill('#pw', 'secret456');
  await M2.tap('#go');
  await screenIs(M2, 'dash');
  await M2.ctx.close();

  // Viewer/officer invite (#v=)
  const K = await phone(viewerInvite);
  await screenIs(K, 'login');
  assert.equal(await K.textContent('#go'), 'הרשמה', 'invited officer lands on signup');
  await K.tap('#notM');
  await screenIs(K, 'welcome');
  assert.ok(await K.evaluate(() => !!store.get('pendingV')), 'pendingV preserved after back arrow');
  await K.tap('#asV');
  await screenIs(K, 'login');
  assert.equal(await K.textContent('#go'), 'הרשמה');
  await K.ctx.close();

  await M.ctx.close();
  assert.deepEqual(errors, [], 'no uncaught page errors');
});
