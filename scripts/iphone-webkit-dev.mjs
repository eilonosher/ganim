// DEV only: teacher, manager and officer on Safari's engine (WebKit) with iPhone screens
import { webkit, devices } from 'playwright-core';
import fs from 'node:fs';
const seed = JSON.parse(fs.readFileSync(new URL('../.dev-seed-output.json', import.meta.url)));
const URL0 = seed.appUrl.replace(/\/$/, ''), OUT = process.argv[2] || '/tmp';
if (!URL0.includes('ganim-app-dev')) throw new Error('DEV only');
const alon = seed.daycares[0], dest = 'אייפון ' + Date.now().toString(36);
const plain = s => (s || '').replace(/\s+/g, ' ');
const until = async (f, what, ms = 30000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return; await new Promise(r => setTimeout(r, 500)); } throw new Error('timeout: ' + what); };
const browser = await webkit.launch();
const errors = [];
const open = async (name, url) => {
  const ctx = await browser.newContext({ ...devices['iPhone 14'], locale: 'he-IL', geolocation: { latitude: 32.703, longitude: 35.443 }, permissions: ['geolocation'] });
  const page = await ctx.newPage();
  page.on('dialog', d => d.accept());
  page.on('pageerror', e => errors.push(name + ': ' + e.message));
  await page.goto(url);
  return page;
};
const screen = async (p, s) => { try { await p.waitForFunction(x => document.body.dataset.screen === x, s, { timeout: 60000 }); } catch (e) { throw new Error(`waited for ${s}, page is on ${await p.evaluate(() => document.body.dataset.screen)}: ${(await p.textContent("body")).replace(/\s+/g, " ").slice(0, 200)}`); } };
const signIn = async (p, a, pick) => {
  await screen(p, 'welcome'); await p.tap('#asM'); await screen(p, 'login');
  await p.waitForTimeout(1500);
  for (let i = 0; i < 3 && await p.evaluate(() => document.body.dataset.screen) === 'login'; i++) {
    await p.fill('#em', a.email); await p.fill('#pw', a.password); await p.tap('#go');
    await p.waitForFunction(() => document.body.dataset.screen !== 'login', null, { timeout: 15000 }).catch(() => {});
  }
  if (pick) { await screen(p, 'orgs'); await p.locator('[data-o]', { hasText: pick }).tap(); }
  await screen(p, 'dash'); await p.waitForSelector('#grpBoard');
};
const [T, M, O] = await Promise.all([open('teacher', alon.teacherInviteUrl), open('manager', URL0), open('officer', URL0)]);
await signIn(M, seed.accounts.manager); await signIn(O, seed.accounts.officer, alon.name);
await screen(T, 'pick'); await T.locator('.name').first().tap(); await screen(T, 'home');
await T.screenshot({ path: `${OUT}/1-teacher-home.png` });
await T.locator('[data-grp]').first().tap();
await T.fill('#dest', dest); await T.fill('#kids', '9'); await T.fill('#staff', '2'); await T.tap('#go');
await screen(T, 'trip');
await T.screenshot({ path: `${OUT}/2-teacher-trip.png` });
await until(async () => plain(await M.textContent('body')).includes(dest), 'manager sees the trip', 60000).catch(async e => { await M.screenshot({ path: `${OUT}/fail-manager.png` }); console.log('MANAGER BOARD', plain(await M.textContent('body')).slice(0, 400)); throw e; });
await until(async () => plain(await O.textContent('body')).includes(dest), 'officer sees the trip');
await M.screenshot({ path: `${OUT}/3-manager-board.png` }); await O.screenshot({ path: `${OUT}/4-officer-board.png` });
const push = await T.evaluate(() => ({ ready: typeof pushReady === 'function' ? pushReady() : null, standalone: typeof standalone === 'function' ? standalone() : null }));
console.log('iPhone in Safari (not home screen): phone notifications offered =', push.ready);
await T.fill('#kidsBack', '9'); await T.tap('#back');
const ok = T.locator('#sheetOk'); if (await ok.count()) await ok.tap();
await screen(T, 'done');
await until(async () => (await M.evaluate(() => document.querySelectorAll('[data-tid]').length)) >= 0 && !(await T.evaluate(() => !!getTrip())), 'trip closed on the teacher phone');
await T.screenshot({ path: `${OUT}/5-teacher-back.png` });
await browser.close();
if (errors.length) { console.error('PAGE ERRORS', errors); process.exit(1); }
console.log('IPHONE WEBKIT OK');
