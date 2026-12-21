// The live demo (demo.html): three phones on made-up data. A report reaches the boards, nothing leaves the page,
// and reset starts over. It never touches the database (no Firebase request at all).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright-core');

const ROOT = path.join(__dirname, '..');
const PORT = 6600 + Math.floor(Math.random() * 300);
const BASE = `http://127.0.0.1:${PORT}/`;
const CHROME = process.env.CHROME || ['/home/ubuntu/.local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let server, browser;

before(async () => {
  server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '--directory', ROOT], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch {} await sleep(100); }
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
});
after(async () => { await browser?.close(); server?.kill(); });

test('demo: report, optional message, late, fewer back, wide board and reset, all on made-up data', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, serviceWorkers: 'block' });
  const out = [], errors = [];
  ctx.on('request', r => { if (!r.url().startsWith(BASE) && !/fonts\.(googleapis|gstatic)\.com/.test(r.url())) out.push(r.url()); });
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(BASE + 'demo.html?free=1');
  const F = w => p.frameLocator(`.col[data-w="${w}"] iframe`);
  const screenOf = w => F(w).locator('body').getAttribute('data-screen');
  const text = w => F(w).locator('#app').innerText();
  const until = async (fn, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (await fn().catch(() => false)) return true; return false; };

  assert.ok(await until(async () => await screenOf('k') === 'kabat' && await screenOf('m') === 'dash' && await screenOf('t') === 'home'), 'every phone starts signed in');
  assert.ok(await until(async () => /30\s*גנים ומעונות/.test(await text('k'))), '30 made-up places');

  await F('t').locator('[data-grp="בוגרים"]').click();
  await F('t').locator('#dest').fill('בריכת הדגים'); await F('t').locator('#kids').fill('12'); await F('t').locator('#staff').fill('2');
  await F('t').locator('#go').click();
  assert.ok(await until(async () => await screenOf('t') === 'trip'));
  assert.ok(await until(async () => (await text('k')).includes('בריכת הדגים') && (await text('m')).includes('בריכת הדגים')), 'the report is on both boards without a message');
  assert.ok(await p.locator('.fake:not([hidden])').count() === 0, 'nothing opened by itself');

  await F('t').locator('#resend').click();
  await F('t').locator('.sheet [data-to="k"]').click();
  const wa = p.locator('.col[data-w="t"] .fake');
  await wa.waitFor();
  assert.match(await wa.innerText(), /יוסי, הקב"ט[\s\S]*בריכת הדגים[\s\S]*לא נשלחת/);
  assert.doesNotMatch(await wa.innerText(), /https?:\/\//, 'no raw address in a message');
  await wa.locator('button').click();

  await p.click('#late');
  assert.ok(await until(async () => /מאחרים/.test(await text('k')) && /מאחרים/.test(await text('m'))), 'late on the boards');
  assert.ok(await until(async () => await screenOf('t') === 'trip' && /הגיע הזמן לעדכן|עברה שעת/.test(await text('t'))), 'late on her phone');

  await F('t').locator('#kidsBack').fill('11'); await F('t').locator('#back').click();
  await F('t').locator('.sheet #sheetOk').click();
  assert.ok(await until(async () => (await text('k')).includes('11 מתוך 12')), 'fewer back on the board');

  await F('k').locator('[data-mwa]').first().click();
  await p.locator('.col[data-w="k"] .fake:not([hidden])').waitFor();
  await p.locator('.col[data-w="k"] .fake button').click();

  await p.click('#wide');
  assert.ok(await until(async () => (await p.frameLocator('#wd iframe').locator('.tile').count()) > 100), 'the wide council board');
  await p.click('#wide');

  await p.click('#reset');
  assert.ok(await until(async () => await screenOf('t') === 'home' && await screenOf('k') === 'kabat' && !(await text('k')).includes('בריכת הדגים')), 'reset starts over');

  assert.deepEqual(out, [], 'no request leaves the page');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('guided demo: the presenter signs in as the officer and walks the whole story, nothing leaves the page', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, serviceWorkers: 'block' });
  const out = [], errors = [];
  ctx.on('request', r => { if (!r.url().startsWith(BASE) && !/fonts\.(googleapis|gstatic)\.com/.test(r.url())) out.push(r.url()); });
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(e.message));
  p.on('dialog', d => d.accept());
  await p.goto(BASE + 'demo.html');
  const F = w => p.frameLocator(`.col[data-w="${w}"] iframe`);
  const screenOf = w => F(w).locator('body').getAttribute('data-screen');
  const text = w => F(w).locator('#app').innerText();
  const until = async (fn, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (await fn().catch(() => false)) return true; return false; };
  const title = () => p.locator('#gTitle').textContent();
  const hint = () => p.locator('#gHint').textContent();

  assert.ok(await until(async () => await screenOf('k') === 'welcome' && await screenOf('m') === 'welcome' && await screenOf('t') === 'welcome'), 'every phone starts signed out');
  assert.equal(await p.locator('#guide').isVisible(), false, 'no bar at the bottom');
  assert.match(await title(), /נכנסים כקב"ט/, 'it opens on the first tap');
  assert.ok(await until(async () => await p.locator('#ring').isVisible()), 'the ring shows where to tap');
  // her own taps and typing move the guide on, Enter too
  await F('k').locator('#asV').click();
  assert.ok(await until(async () => await screenOf('k') === 'login'));
  await F('k').locator('#em').fill('me@moatza.org.il'); await F('k').locator('#pw').fill('secret12');
  await F('k').locator('#pw').press('Enter');
  assert.ok(await until(async () => await screenOf('k') === 'kabat' && /הקב"ט פותח מעון/.test(await title())), 'signed in as the officer, the next part starts by itself');

  // the rest only by mouse clicks on the ring: a click on a field fills it, a click on a button presses it
  const titles = new Set();
  let enterTried = false, boards = false, links = 0;
  for (const end = Date.now() + 150000; Date.now() < end;) {
    const t = await title(); titles.add(t);
    if (/שליטה, בלי לתפעל/.test(t)) break;
    if (!enterTried && /חזרו פחות ילדים/.test(t) && await screenOf('t') === 'trip') {
      enterTried = true;
      const h = await hint();
      await F('t').locator('#kidsBack').fill('11'); await F('t').locator('#kidsBack').press('Enter');
      await sleep(400);
      assert.equal(await hint(), h, 'Enter in the count does not count as "חזרנו"');
    }
    if (!boards && /וואטסאפ\? רק אם רוצים/.test(t) && titles.has('הלוחות התעדכנו מיד')) {
      boards = true;
      assert.ok((await text('k')).includes('גן הפסלים') && (await text('m')).includes('גן הפסלים'), 'the report reached both boards');
      assert.equal(await p.locator('.fake:not([hidden])').count(), 0, 'no message opened by itself');
    }
    for (const m of await p.locator('.fake:not([hidden]) .m').allInnerTexts()) { assert.doesNotMatch(m, /https?:\/\//, 'no raw address in a message'); links += /לחיצה לכניסה/.test(m); }
    if (!(await until(() => p.locator('#ring').isVisible(), 3000))) continue;
    await sleep(350);
    const b = await p.locator('#ring').boundingBox();
    if (b) await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await sleep(600);
  }
  assert.match(await title(), /שליטה, בלי לתפעל/, 'reached the end, last at ' + await title());
  assert.ok(enterTried && boards && links > 0, 'links in the messages are buttons');
  assert.ok(titles.size >= 21, 'every part was shown: ' + titles.size);
  assert.ok(await until(async () => !(await p.locator('#ring').isVisible())), 'nothing left to tap');
  assert.ok((await p.frameLocator('#wd iframe').locator('#app').innerText()).length > 100);
  assert.equal(await screenOf('t'), 'done');

  // the end waits for her: the officer's board stays, in wide or on his phone
  await sleep(2500);
  assert.match(await title(), /שליטה, בלי לתפעל/, 'the end does not move on by itself');
  await p.click('#wide');
  assert.ok(await until(async () => await screenOf('k') === 'kabat' && await p.locator('#row').isVisible()), 'back to the three phones');
  await p.click('#wide');
  assert.ok(await until(async () => await p.locator('#wd').isVisible()));

  // then the price, one option at a time
  await p.click('#toPrice');
  const slide = () => p.locator('#price .ps:not([hidden])').innerText();
  assert.match(await slide(), /אפליקציה בחנויות[\s\S]*17,000[\s\S]*תחזוקה שוטפת, כולל מינוי אחראי מערכת/);
  await p.click('#pNext');
  assert.match(await slide(), /מערכת וובית במסך הבית[\s\S]*7,900[\s\S]*תחזוקה שוטפת, כולל מינוי אחראי מערכת/);
  await p.click('#pNext');
  const care = await slide();
  for (const x of [/תחזוקה חודשית/, /כולל מינוי אחראי מערכת/, /30 ₪[\s\S]*לכל גן, בחודש/, /30 גנים[\s\S]*900 ₪[\s\S]*לחודש/, /לפני מע"מ/]) assert.match(care, x);
  await p.keyboard.press('ArrowLeft');
  const extras = await slide();
  for (const x of [/התראות לטלפון[\s\S]*3,000/, /וואטסאפ אוטומטי[\s\S]*5,000/, /ייצוא לאקסל[\s\S]*2,000/]) assert.match(extras, x);
  assert.equal(await p.locator('#pNext').isDisabled(), true);
  await p.click('#pX');
  assert.equal(await p.locator('#price').isVisible(), false);

  await p.click('#toFree');
  assert.ok(await until(async () => await screenOf('k') === 'kabat' && await screenOf('t') === 'home'), 'the free demo is one tap away');
  assert.deepEqual(out, [], 'no request leaves the page');
  assert.deepEqual(errors, []);
  await ctx.close();
});
