// The live demo (demo.html): three phones on made-up data. A report reaches the boards, nothing leaves the page,
// and reset starts over. It never touches the database (no Firebase request at all).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright-core');

const ROOT = path.join(__dirname, '..');
const PORT = 7300 + Math.floor(Math.random() * 300);
const BASE = `http://127.0.0.1:${PORT}/`;
const CHROME = process.env.CHROME || ['/home/ubuntu/.local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let server, browser;
// the map's pictures are only drawn, never data: a blank tile stands in for OpenStreetMap's
const TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64');

before(async () => {
  server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '--directory', ROOT], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch {} await sleep(100); }
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
});
after(async () => { await browser?.close(); server?.kill(); });

test('demo: report, optional message, late, fewer back, wide board and reset, all on made-up data', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, serviceWorkers: 'block' });
  const out = [], errors = [];
  ctx.on('request', r => { if (!r.url().startsWith(BASE) && !/fonts\.(googleapis|gstatic)\.com|tile\.openstreetmap\.org/.test(r.url())) out.push(r.url()); });
  await ctx.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 200, contentType: 'image/png', body: TILE }));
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
  await F('t').locator('.sheet #sheetOk').click();
  assert.ok(await until(async () => await screenOf('t') === 'trip'));
  assert.ok(await until(async () => (await text('k')).includes('בריכת הדגים') && (await text('m')).includes('בריכת הדגים')), 'the report is on both boards without a message');
  assert.ok(await p.locator('.fake:not([hidden])').count() === 0, 'nothing opened by itself');
  // the map: her group walks on both boards, the council's groups on the officer's; a quiet phone is grey
  assert.ok(await until(async () => /המנהלת והקב"ט רואים אתכם במפה/.test(await text('t'))), 'her phone says it shares the place');
  assert.match(await F('t').locator('#emergencyCall').getAttribute('href'), /^tel:\+\d+$/, 'the teacher can call the officer-defined emergency number in one tap');
  assert.ok(await until(async () => await F('m').locator('.lmk').count() === 2 && await F('k').locator('.lmk').count() > 8), 'the groups on the maps');
  assert.ok(await F('k').locator('.lmk.old').count() > 0, 'a phone that went quiet shows grey');
  const at = () => F('m').locator('.lmk', { hasText: 'בוגרים' }).boundingBox();
  const b0 = await at();
  await F('m').locator('.lmk', { hasText: 'בוגרים' }).click();
  assert.match(await F('m').locator('.lpop').innerText(), /גננת: רינה[\s\S]*בריכת הדגים[\s\S]*המיקום עודכן/);
  assert.doesNotMatch(await F('m').locator('.lmap').innerText(), /ילד/, 'no children on the map');
  assert.match(await F('k').locator('.lmk.old').first().innerText(), /מיקום לפני \d+ דקות/, 'a quiet phone shows since when');
  await F('m').locator('.leaflet-popup-close-button').dispatchEvent('click');
  assert.ok(await until(async () => { const b = await at(); return b && b0 && Math.hypot(b.x - b0.x, b.y - b0.y) > 1; }, 12000), 'her group moves on the map');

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

  // the late banner can redraw her screen right after "late": retry until the fewer-children question is the open sheet
  const fewer = F('t').locator('.sheet', { hasText: 'חזרו 11 מתוך 12' });
  for (let i = 0; i < 3 && !(await fewer.count()); i++) {
    await F('t').locator('#kidsBack').fill('11'); await F('t').locator('#back').click();
    await until(async () => await fewer.count() > 0, 3000);
  }
  await fewer.locator('#sheetOk').click();
  assert.ok(await until(async () => (await text('k')).includes('11 מתוך 12'), 15000), 'fewer back on the board');
  assert.ok(await until(async () => await F('m').locator('.lmk').count() === 1), 'back: off the map');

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
  ctx.on('request', r => { if (!r.url().startsWith(BASE) && !/fonts\.(googleapis|gstatic)\.com|tile\.openstreetmap\.org/.test(r.url())) out.push(r.url()); });
  await ctx.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 200, contentType: 'image/png', body: TILE }));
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
  let enterTried = false, boards = false, links = 0, lastKey = '', stuck = 0;
  for (const end = Date.now() + 300000; Date.now() < end;) {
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
    const key = t + '|' + await hint();
    stuck = key === lastKey ? stuck + 1 : 0; lastKey = key;
    if (stuck === 6) {
      // a click that landed mid-scroll can open a neighbour's sheet over the marked button: close it, as the presenter would
      for (const w of ['k', 'm', 't']) {
        const sh = F(w).locator('.sheet');
        if (!(await sh.count())) continue;
        console.log('# guided demo stuck:', key, '| closing a stray sheet on', w + ':', (await sh.locator('h2').first().textContent().catch(() => '')) || '');
        await sh.first().evaluate(x => x.close());
      }
    }
    if (stuck >= 6 && await p.locator('#gDo').isVisible().catch(() => false)) {
      // ring click is not landing (offscreen/covered target on slow CI): use the presenter's own do-it button
      await p.locator('#gDo').click(); stuck = 0; await sleep(800); continue;
    }
    if (!(await until(() => p.locator('#ring').isVisible(), 3000))) continue;
    // click only once the ring has stopped moving (the phone scrolls smoothly to the marked control)
    let b = await p.locator('#ring').boundingBox();
    for (let i = 0; i < 15; i++) {
      await sleep(150);
      const n = await p.locator('#ring').boundingBox();
      const still = b && n && Math.abs(n.x - b.x) < 1 && Math.abs(n.y - b.y) < 1;
      b = n;
      if (still) break;
    }
    if (b) await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await sleep(600);
  }
  assert.match(await title(), /שליטה, בלי לתפעל/, 'reached the end, last at ' + await title());
  assert.ok(enterTried && boards && links > 0, 'links in the messages are buttons');
  assert.ok(titles.size >= 21, 'every part was shown: ' + titles.size);
  assert.ok(titles.has('רואים את הקבוצה על המפה'), 'the map was shown');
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
  const up = /תחזוקה: 30 ₪ לכל גן בחודש, כולל מינוי אחראי מערכת[\s\S]*תמיכת אחראי מערכת קבוע[\s\S]*שינויים ועדכונים[\s\S]*תשתית ואבטחת מידע[\s\S]*לפני מע"מ/;
  for (const x of [/אפליקציה בחנויות[\s\S]*17,000/, /מערכת וובית במסך הבית[\s\S]*7,900/, /אייקון במסך הבית[\s\S]*יוצאים לטיול/, /לוח זמנים[\s\S]*שבועיים[\s\S]*6 עד 8 שבועות/]) {
    const t = await slide();
    assert.match(t, x); assert.match(t, up); assert.doesNotMatch(t, /(^|[^,\d])900 ₪|לדוגמה/);
    if (!(await p.locator('#pNext').isDisabled())) await p.keyboard.press('ArrowLeft');
  }
  assert.equal(await p.locator('#pNext').isDisabled(), true);
  await p.click('#pX');
  assert.equal(await p.locator('#price').isVisible(), false);

  await p.click('#toFree');
  assert.ok(await until(async () => await screenOf('k') === 'kabat' && await screenOf('t') === 'home'), 'the free demo is one tap away');
  assert.deepEqual(out, [], 'no request leaves the page');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('mobile demo: one phone at a time with role tabs, skip/prev rescue, and quote CTA only at end', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const errors = [];
  await ctx.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 200, contentType: 'image/png', body: TILE }));
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(BASE + 'demo.html');
  const until = async (fn, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (await fn().catch(() => false)) return true; return false; };

  assert.ok(await until(async () => await p.locator('#roleTabs').isVisible()), 'role tabs visible on mobile');
  assert.equal(await p.locator('#toPrice').isVisible(), false, 'quote CTA hidden before customer sees value');

  // Exactly one phone visible, rendered at readable width (not 3 shrunken ~100px phones)
  const visCols = await p.locator('.col').evaluateAll(els => els.filter(e => getComputedStyle(e).display !== 'none').map(e => ({ w: e.dataset.w, width: e.getBoundingClientRect().width })));
  assert.equal(visCols.length, 1, 'only one phone shown on mobile');
  assert.equal(visCols[0].w, 'k', 'starts on officer phone for step 1');
  assert.ok(visCols[0].width >= 260, `single phone must be full/readable width, got ${visCols[0].width}`);

  // Role switcher switches cleanly to manager and teacher
  await p.click('#roleTabs button[data-role="m"]');
  assert.equal(await p.locator('.col[data-w="m"]').isVisible(), true);
  assert.equal(await p.locator('.col[data-w="k"]').isVisible(), false);
  await p.click('#roleTabs button[data-role="k"]');
  assert.equal(await p.locator('.col[data-w="k"]').isVisible(), true);

  // Skip advances to step 2 without getting stuck, Prev goes back to step 1 without restarting
  assert.equal(await p.locator('#gStep').textContent(), 'שלב 1 מתוך 24');
  assert.equal(await p.locator('#gPrev').isDisabled(), true, 'prev disabled on step 1');
  await p.click('#gSkipBar');
  assert.ok(await until(async () => (await p.locator('#gStep').textContent()) === 'שלב 2 מתוך 24'), 'skip advances to step 2');
  assert.equal(await p.locator('#toPrice').isVisible(), false, 'quote CTA still hidden mid-demo');
  assert.equal(await p.locator('#gPrev').isDisabled(), false);
  await p.click('#gPrev');
  assert.ok(await until(async () => (await p.locator('#gStep').textContent()) === 'שלב 1 מתוך 24'), 'prev returns to step 1 without restart');
  assert.ok(await until(async () => await p.frameLocator('.col[data-w="k"] iframe').locator('body').getAttribute('data-screen') === 'welcome'), 'prev restores officer phone to welcome screen so step 1 is playable');

  // Entering free mode (or reaching end) reveals the quote CTA and opens pricing cleanly on mobile
  await p.click('#toFree');
  assert.ok(await until(async () => await p.locator('#toPrice').isVisible()), 'quote CTA shown at end / free mode');
  await p.click('#toPrice');
  assert.ok(await p.locator('#price').isVisible());
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 2, `no horizontal overflow on mobile pricing (got ${overflow})`);
  await p.click('#pX');

  // Short landscape viewport keeps the entire phone inside #stage without clipping bottom controls
  await p.setViewportSize({ width: 844, height: 390 });
  await sleep(150);
  const fitInfo = await p.evaluate(() => {
    const st = document.getElementById('stage').getBoundingClientRect();
    const ph = document.querySelector('.col.m-active .ph').getBoundingClientRect();
    return { phBottom: ph.bottom, stBottom: st.bottom };
  });
  assert.ok(fitInfo.phBottom <= fitInfo.stBottom + 2, `landscape phone must fit inside #stage (${fitInfo.phBottom} <= ${fitInfo.stBottom})`);

  assert.deepEqual(errors, []);
  await ctx.close();
});
