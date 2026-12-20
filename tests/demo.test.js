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
  await p.goto(BASE + 'demo.html');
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
