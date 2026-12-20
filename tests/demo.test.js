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

  await F('t').locator('[data-grp="חצב"]').click();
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
  const title = () => p.locator('#gTitle').innerText();
  const stepNo = async () => +(await p.locator('#gStep').innerText()).match(/\d+/)[0];

  assert.ok(await until(async () => await screenOf('k') === 'welcome' && await screenOf('m') === 'welcome' && await screenOf('t') === 'welcome'), 'every phone starts signed out');
  assert.equal(await p.locator('#gNext').isDisabled(), false, 'the opening is a talk step');
  await p.click('#gNext');
  assert.match(await title(), /נכנסים כקב"ט/);
  assert.ok(await p.locator('#gNext').isDisabled(), 'next waits for her tap');
  assert.ok(await until(async () => await p.locator('#ring').isVisible()), 'the ring shows where to tap');
  // her own taps move the guide on
  await F('k').locator('#asV').click();
  assert.ok(await until(async () => await screenOf('k') === 'login'));
  await F('k').locator('#em').fill('me@moatza.org.il'); await F('k').locator('#pw').fill('secret12');
  await F('k').locator('#pw').press('Enter');
  assert.ok(await until(async () => await screenOf('k') === 'kabat' && !(await p.locator('#gNext').isDisabled())), 'signed in as the officer, the step is done');

  // the rest by the helper button and the next button, as a clicker would
  const seen = new Set();
  let enterTried = false;
  for (const end = Date.now() + 150000; Date.now() < end;) {
    const n = await stepNo(); seen.add(n);
    if (/שליטה, בלי לתפעל/.test(await title())) break;
    if (!enterTried && /חזרו פחות ילדים/.test(await title()) && await screenOf('t') === 'trip') {
      enterTried = true;
      const hint = await p.locator('#gHint').innerText();
      await F('t').locator('#kidsBack').fill('11'); await F('t').locator('#kidsBack').press('Enter');
      await sleep(400);
      assert.equal(await p.locator('#gHint').innerText(), hint, 'Enter in the count does not count as "חזרנו"');
    }
    if (!(await p.locator('#gNext').isDisabled())) await p.click('#gNext');
    else if (await p.locator('#gDo').isVisible()) await p.click('#gDo');
    await sleep(500);
    if (n === 13 && await stepNo() === 14) {
      assert.ok((await text('k')).includes('גן הפסלים') && (await text('m')).includes('גן הפסלים'), 'the report reached both boards');
      assert.equal(await p.locator('.fake:not([hidden])').count(), 0, 'no message opened by itself');
    }
  }
  assert.match(await title(), /שליטה, בלי לתפעל/, 'reached the end, last at ' + await stepNo());
  assert.ok(enterTried);
  assert.equal(seen.size, await stepNo() - 1);
  assert.ok((await p.frameLocator('#wd iframe').locator('#app').innerText()).length > 100);
  assert.equal(await screenOf('t'), 'done');

  await p.click('#gNext');
  assert.ok(await until(async () => await screenOf('k') === 'kabat' && await screenOf('t') === 'home'), 'the end opens the free demo');
  assert.deepEqual(out, [], 'no request leaves the page');
  assert.deepEqual(errors, []);
  await ctx.close();
});
