// Strict checks of the redesign, against the Firebase emulators: every bottom sheet can be dismissed without doing anything,
// a short return needs a second yes, double taps write once, and every screen fits a 320px phone. WhatsApp is mocked.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const { chromium, devices } = require('playwright-core');

const ROOT = path.join(__dirname, '..');
const PORT = 7600 + Math.floor(Math.random() * 800);
const BASE = `http://127.0.0.1:${PORT}/`;
const CHROME = process.env.CHROME || ['/home/ubuntu/.local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const plain = s => String(s).replace(/[\u2066-\u2069]/g, '');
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

async function phone(url = BASE) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', reducedMotion: 'reduce' });
  const net = { ntfy: [], sent: [] };
  await ctx.route(/ntfy\.sh/, r => r.fulfill({ status: 200, body: '', headers: { 'access-control-allow-origin': '*' } }));
  await ctx.route(/wa\.me|whatsapp/, r => { net.sent.push(decodeURIComponent(r.request().url())); return r.fulfill({ body: 'whatsapp', contentType: 'text/html' }); });
  const p = await ctx.newPage();
  p.on('dialog', d => d.accept());
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(url);
  return Object.assign(p, { net, ctx });
}
const toastIs = (p, text) => p.waitForFunction(t => !document.querySelector('#toast').hidden && document.querySelector('#toast').textContent.includes(t), text, { timeout: 15000 });
const screenIs = (p, s) => p.waitForFunction(s => document.body.dataset.screen === s, s, { timeout: 20000 });
async function until(fn, what, ms = 20000) { const end = Date.now() + ms; while (Date.now() < end) { const v = await fn(); if (v) return v; await sleep(200); } assert.fail('timed out: ' + what); }
const press = (p, sel) => p.evaluate(sel => { const e = document.querySelector(sel); e.scrollIntoView({ block: 'center' }); e.click(); }, sel);
const hideToast = p => p.evaluate(() => { document.querySelector('#toast').hidden = true; });
async function signUp(p, email, as = '#asM', pass = 'secret123') {
  await screenIs(p, 'welcome'); await p.tap(as);
  await screenIs(p, 'login'); await p.tap('#mode');
  await p.fill('#em', email); await p.fill('#pw', pass); await p.tap('#go');
}
const link = p => p.evaluate(() => fb.getKeys(oid).then(k => inviteLink(k.tk, 't')));
async function fillOut(p, { grp, dest = 'הספרייה', kids = '12', staff = '2', eta = '' }) {
  if (grp) await p.locator('[data-grp]', { hasText: grp }).first().tap();
  await p.fill('#dest', dest); await p.fill('#kids', String(kids)); await p.fill('#staff', String(staff)); await p.fill('#eta', eta);
  await hideToast(p); await p.tap('#go');
  await sheetOpen(p); await p.tap('#sheetOk');
}
const trips = (p, o) => p.evaluate(o => fb.monthTrips(o || oid, monthOf(Date.now())), o);
async function teacher(inv, name) {
  const t = await phone(inv);
  await screenIs(t, 'pick');
  await t.locator('.name', { hasText: name }).first().tap(); await screenIs(t, 'home');
  await t.evaluate(() => { window.__wa = []; sendWhatsApp = (m, to) => window.__wa.push({ m, to }); });
  return t;
}

async function small(url = BASE) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await ctx.route(/ntfy\.sh/, r => r.fulfill({ status: 200, body: '', headers: { 'access-control-allow-origin': '*' } }));
  await ctx.route(/wa\.me|whatsapp/, r => r.fulfill({ body: 'whatsapp', contentType: 'text/html' }));
  const p = await ctx.newPage();
  p.on('dialog', d => { errors.push('browser dialog: ' + d.message()); d.dismiss(); });
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(url);
  return Object.assign(p, { ctx });
}
const sheetOpen = p => p.waitForSelector('.sheet #sheetOk', { timeout: 5000 });
const sheetGone = p => p.waitForFunction(() => !document.querySelector('.sheet'), null, { timeout: 5000 });
const overflow = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const placePhone = () => K.evaluate(o => fb.viewOrgs().then(l => l.find(x => x.oid === o).phone), pid);
async function fits(p, what) {
  assert.ok(await overflow(p) <= 0, `${what}: no sideways scroll at 320px`);
  const off = await p.evaluate(() => [...document.querySelectorAll('button, a.btn, input')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1); }).map(e => e.id || e.className || e.textContent.trim().slice(0, 20)));
  assert.deepEqual(off, [], `${what}: every control inside the screen`);
}

let K, M, inv, pid;

test('setup: an officer opens a place, a manager joins by the code and adds a class and teachers', async () => {
  K = await phone();
  await signUp(K, `strict-k-${uniq}@example.com`, '#asV'); await screenIs(K, 'kabat');
  await K.tap('[data-ktab="places"]'); await K.tap('#newPlace');
  await K.fill('#placeName', 'מעון הבדיקה'); await K.fill('#placePhone', '050-1112233'); await K.tap('#placeOk');
  await K.waitForSelector('#placeCode');
  await K.tap('#placeRev');
  const code = (await K.textContent('#placeCode')).trim();
  pid = await K.evaluate(() => fb.viewOrgs().then(l => l.find(o => o.name === 'מעון הבדיקה').oid));
  await K.tap('#placeNo'); await sheetGone(K);
  M = await phone();
  await signUp(M, `strict-m-${uniq}@example.com`); await screenIs(M, 'orgs');
  await M.fill('#code', code); await M.tap('#codeOk'); await screenIs(M, 'setup');
  await M.fill('#gName', 'חצב'); await M.fill('#gAge', '2–3'); await press(M, '#gAdd');
  for (const t of ['רינה', 'שירה']) { await M.fill('#teachers', t); await press(M, '#tAdd'); }
  await M.fill('#mph', '052-7778899');
  await hideToast(M); await press(M, '#save'); await toastIs(M, 'נ');
  inv = await until(() => link(M).catch(() => null), 'teacher link');
});

test('officer report number: Escape, the backdrop and "ביטול" change nothing; a bad number is refused; Enter saves', async () => {
  await K.tap('[data-ktab="places"]');
  const btn = `[data-tel="${pid}"]`;
  const before = await placePhone();
  await K.tap(btn); await sheetOpen(K);
  assert.equal(await K.getAttribute('.sheet', 'role'), 'dialog');
  assert.equal(await K.getAttribute('.sheet', 'aria-modal'), 'true');
  assert.equal(await K.evaluate(() => document.activeElement?.id), 'sheetIn', 'the number field has the focus');
  for (const k of ['Shift+Tab', 'Shift+Tab', 'Shift+Tab', 'Tab', 'Tab', 'Tab', 'Tab']) {
    await K.keyboard.press(k);
    assert.ok(await K.evaluate(() => !!document.activeElement?.closest('.sheet')), `focus stays in the sheet after ${k}`);
  }
  await K.fill('#sheetIn', '052-0000000'); await K.keyboard.press('Escape'); await sheetGone(K);
  await K.tap(btn); await sheetOpen(K); await K.fill('#sheetIn', '052-0000000'); await K.mouse.click(160, 30); await sheetGone(K);
  await K.tap(btn); await sheetOpen(K); await K.fill('#sheetIn', '052-0000000'); await K.tap('#sheetNo'); await sheetGone(K);
  await sleep(800);
  assert.equal(await placePhone(), before, 'dismissed three ways, the number did not change');
  await K.tap(btn); await sheetOpen(K); await K.fill('#sheetIn', '12'); await hideToast(K); await K.tap('#sheetOk'); await toastIs(K, 'לא תקין');
  assert.equal(await placePhone(), before);
  await K.tap(btn); await sheetOpen(K); await K.fill('#sheetIn', '053-1234567'); await K.press('#sheetIn', 'Enter'); await sheetGone(K);
  await until(async () => await placePhone() === '972531234567', 'Enter saved the new number');
  await until(async () => (await M.evaluate(() => cfg?.phone || '')).endsWith('531234567'), 'the manager got the new number');
});

test('officer "new code": dismissing keeps the managers in', async () => {
  await K.tap(`[data-drop="${pid}"]`); await sheetOpen(K); await K.tap('#sheetNo'); await sheetGone(K);
  await sleep(1000);
  assert.equal(await M.evaluate(() => document.body.dataset.screen) !== 'orgs', true, 'the manager is still inside');
  assert.ok(await M.evaluate(o => fb.watchOrg ? new Promise(r => fb.watchOrg(o, r)).then(Boolean) : true, pid), 'the manager still reads her place');
});

test('manager "take a teacher out": dismissing keeps her and her code', async () => {
  await M.tap('[data-tab="setup"]'); await screenIs(M, 'setup');
  await M.waitForSelector('#tcodes [data-tx]');
  const before = await M.evaluate(() => fb.getKeys(oid).then(k => k.pc));
  await press(M, '#tcodes [data-tx]'); await sheetOpen(M); await M.keyboard.press('Escape'); await sheetGone(M);
  await sleep(800);
  assert.deepEqual(await M.evaluate(() => fb.getKeys(oid).then(k => k.pc)), before, 'same codes after dismissing');
  assert.equal(await M.locator('#tcodes .tcr').count(), 2, 'both teachers still listed');
});

let T;
test('a short return needs a second yes: "סופרים שוב" writes nothing; a double tap writes once; nothing is sent by itself', async () => {
  T = await teacher(inv, 'רינה');
  await fillOut(T, { grp: 'חצב', dest: 'הגינה', kids: '10' }); await screenIs(T, 'trip');
  await until(async () => (await trips(M, pid)).some(t => t.status === 'out' && t.dest === 'הגינה'), 'trip on the board');
  await sleep(800);
  const sent = 0;
  assert.equal(await T.evaluate(() => window.__wa.length), sent, 'going out opens no message');
  await T.fill('#kidsBack', '8'); await T.tap('#back'); await sheetOpen(T);
  assert.ok(plain(await T.textContent('.sheet')).includes('8 מתוך 10'), 'the sheet says how many returned');
  await T.tap('#sheetNo'); await sheetGone(T); await sleep(1200);
  assert.equal(await T.evaluate(() => document.body.dataset.screen), 'trip', 'still on the trip screen');
  assert.equal(await T.evaluate(() => window.__wa.length), sent, 'no message sent');
  assert.equal((await trips(M, pid)).find(t => t.dest === 'הגינה').status, 'out', 'nothing written');
  await T.tap('#back'); await sheetOpen(T); await T.keyboard.press('Escape'); await sheetGone(T); await sleep(500);
  assert.equal(await T.evaluate(() => document.body.dataset.screen), 'trip', 'Escape is also "not yet"');
  await T.tap('#back'); await sheetOpen(T);
  await T.evaluate(() => { const b = document.querySelector('#sheetOk'); b.click(); b.click(); });
  await screenIs(T, 'done');
  await until(async () => (await trips(M, pid)).find(t => t.dest === 'הגינה').status === 'back', 'the return is saved');
  const g = (await trips(M, pid)).filter(t => t.dest === 'הגינה');
  assert.equal(g.length, 1); assert.equal(g[0].back, 8);
  assert.equal(await T.evaluate(() => window.__wa.length), sent, 'the return opens no message either');
});

test('the optional message: she picks the manager or the officer, or lets it go', async () => {
  await T.tap('#resend'); await T.waitForSelector('.sheet [data-to="m"]');
  const txt = plain(await T.textContent('.sheet'));
  assert.ok(txt.includes('למנהלת') && txt.includes('לקב"ט') && txt.includes('הדיווח כבר מופיע בלוח'), txt);
  await T.tap('.sheet #sheetNo'); await sheetGone(T);
  assert.equal(await T.evaluate(() => window.__wa.length), 0, '"לא עכשיו" sends nothing');
  await T.tap('#resend'); await T.tap('.sheet [data-to="m"]'); await sheetGone(T);
  await T.tap('#resend'); await T.tap('.sheet [data-to="k"]'); await sheetGone(T);
  const w = await T.evaluate(() => window.__wa);
  assert.equal(w.length, 2);
  assert.equal(w[0].to, '972527778899', 'to the manager');
  assert.ok(!w[1].to, 'to the report number');
  assert.ok(w[0].m.includes('8 מתוך 10'), w[0].m);
  // one number for both: no choice, it goes by the report route (SMS stays SMS)
  const keep = await T.evaluate(() => { const k = { phone: cfg.phone, ch: cfg.ch }; cfg.phone = cfg.mph; cfg.ch = 'sms'; return k; });
  await T.tap('#resend'); await sleep(400);
  assert.equal(await T.locator('.sheet').count(), 0, 'no choice for one number');
  assert.ok(!(await T.evaluate(() => window.__wa.at(-1).to)), 'by the report route');
  // no report number: the manager, or a contact she picks
  await T.evaluate(() => { cfg.phone = ''; cfg.ch = ''; });
  await T.tap('#resend'); await T.waitForSelector('.sheet [data-to="k"]');
  assert.ok(plain(await T.textContent('.sheet')).includes('לאיש קשר שאבחר'));
  await T.tap('.sheet #sheetNo'); await sheetGone(T);
  await T.evaluate(k => Object.assign(cfg, k), keep);
});

test('the boards put the short return on top, before a late group, and show each class once', async () => {
  const S = await teacher(inv, 'שירה');
  const eta = await S.evaluate(() => new Date(Date.now() + 3 * 3600000).toTimeString().slice(0, 5));
  await fillOut(S, { grp: 'חצב', dest: 'הים', kids: '5', eta });
  await sleep(300);
  await M.tap('[data-tab="dash"]'); await screenIs(M, 'dash');
  await until(async () => plain(await M.textContent('.strip')).includes('פחות ילדים'), 'manager strip leads with the short return');
  const rows = () => M.locator('#grpBoard .rr, #grpBoard > *').count();
  const all = await rows();
  await M.tap('[data-kf="out"]');
  if (await M.locator('[data-kf="kids"]').count()) {
    await M.tap('[data-kf="kids"]'); await sleep(300);
    assert.equal(await M.getAttribute('[data-kf="out"]', 'aria-pressed'), 'true', 'tapping "children outside" keeps the trip filter');
  }
  await M.tap('[data-kf="out"]');
  await until(async () => await rows() === all && !(await M.locator('.kpi.on').count()), 'a second tap on the number brings every class back');
  await K.tap('[data-ktab="dash"]'); await screenIs(K, 'kabat');
  await until(async () => plain(await K.textContent('.strip')).includes('פחות ילדים'), 'officer strip leads with the short return');
  const tiles = await K.locator('.tile[data-u]').allTextContents();
  assert.equal(tiles.filter(t => t.includes('חצב')).length, 1, 'the class appears once in the squares');
  assert.equal(await K.locator(`a[href^="tel:+972527778899"]`).count() >= 1, true, 'officer can call the manager');
  assert.equal(await K.locator(`[data-mwa="${pid}"]`).count() >= 1, true, 'officer can WhatsApp the manager');
  const rings = await K.locator('.ring').evaluateAll(fs => fs.map(f => f.getAttribute('aria-label').replace(/[\u2066-\u2069]/g, '')));
  assert.ok(rings.some(r => r.startsWith('הכיתות עכשיו:') && /דורש טיפול [1-9]/.test(r)), 'the class ring counts the class that needs attention: ' + rings);
  assert.ok(rings.some(r => r.startsWith('ילדים בחוץ לפי גיל:')), 'a ring of the children outside');
  await K.tap('[data-ktab="rep"]'); await K.waitForSelector('.cc', { timeout: 20000 });
  const month = await K.locator('.ring').evaluateAll(fs => fs.map(f => f.getAttribute('aria-label')));
  assert.ok(month.some(r => r.startsWith('עמידה בזמנים:') && /חזרו עם פחות ילדים [1-9]/.test(r)), 'the month ring counts the short return: ' + month);
  await K.tap('[data-ktab="dash"]');
  await S.tap('#cancel'); await sheetOpen(S); await S.tap('#sheetNo'); await sheetGone(S); await sleep(800);
  assert.equal(await S.evaluate(() => document.body.dataset.screen), 'trip', 'cancel dismissed keeps the trip');
  assert.ok((await trips(M, pid)).some(t => t.dest === 'הים' && t.status === 'out'));
  await S.tap('#cancel'); await sheetOpen(S); await S.tap('#sheetOk'); await screenIs(S, 'home');
  await until(async () => (await trips(M, pid)).find(t => t.dest === 'הים').status === 'cancel', 'cancel saved');
  await S.ctx.close();
});

test('every teacher has her own code: she comes in as herself, reports only as herself, and taking her out leaves the others in', async () => {
  await M.tap('[data-tab="setup"]'); await screenIs(M, 'setup');
  await M.fill('#teachers', 'נגה'); await press(M, '#tAdd'); await hideToast(M); await press(M, '#save'); await toastIs(M, 'נשמר');
  const codeOf = async n => {
    const el = await M.waitForSelector(`[data-tcode="${n}"]`, { timeout: 15000 });
    const txt = plain(await el.textContent()).trim();
    if (txt.includes('•')) {
      await M.locator(`[data-tcode="${n}"] + [data-trev]`).evaluate(b => b.click());
    }
    return plain(await M.textContent(`[data-tcode="${n}"]`)).trim();
  };
  const noga = await codeOf('נגה'), shira = await codeOf('שירה');
  assert.match(noga, /^[A-Z0-9]{4}-[A-Z0-9]{4}$/, 'a code of 8, shown in two halves');
  assert.notEqual(noga, shira, 'a different code for each teacher');
  const typed = async (p, v) => {
    await screenIs(p, 'welcome'); await p.tap('#asT'); await p.waitForSelector('#paste');
    await p.fill('#paste', v); await hideToast(p); await p.tap('#pasteOk');
  };
  const N = await phone();
  await typed(N, 'abc'); await toastIs(N, 'לא שלם');
  await N.fill('#paste', 'zzzz-zzzz'); await hideToast(N); await N.tap('#pasteOk'); await toastIs(N, 'הקוד לא נמצא');
  await N.fill('#paste', ' ' + noga.toUpperCase() + ' '); await hideToast(N); await N.tap('#pasteOk');
  // no picking a name: the code is hers
  await screenIs(N, 'home');
  assert.equal(plain(await N.textContent('.pt')), 'נגה');
  assert.equal(await N.locator('#switch').count(), 0, 'she cannot switch to another name');
  await N.reload(); await screenIs(N, 'home');
  const S = await phone(await M.evaluate(c => inviteLink(c, 't'), shira.replace('-', '').toLowerCase()));
  await screenIs(S, 'home');
  assert.equal(plain(await S.textContent('.pt')), 'שירה');
  // the database itself refuses a report under another teacher's name
  const place = await M.evaluate(() => oid);
  const put = (p, by) => p.evaluate(([by, o]) => fb.putTrip(o, newTripId(), { by, grp: '', age: '', dest: 'בדיקה', kids: 3, staff: 1, start: Date.now(), eta: null, r: Date.now() + 3600000, status: 'out', back: null, at: Date.now(), month: monthOf(Date.now()), uid: fb.user().uid }).then(() => 'ok', e => e.code), [by, place]);
  assert.equal(await put(S, 'רינה'), 'permission-denied', 'no report as someone else');
  // the manager takes Noga out: only her phone is disconnected and only her code stops
  await M.waitForSelector('[data-tcode="נגה"]');
  const i = await M.evaluate(() => [...document.querySelectorAll('#tcodes [data-tcode]')].findIndex(x => x.dataset.tcode === 'נגה'));
  await press(M, `#tcodes [data-tx="${i}"]`); await sheetOpen(M); await hideToast(M); await M.tap('#sheetOk');
  await toastIs(M, 'נגה הוצאה');
  await until(async () => plain(await N.textContent('body')).includes('הקוד שלך כבר לא פעיל'), 'her phone is disconnected');
  assert.equal(await put(N, 'נגה'), 'permission-denied', 'she can no longer report');
  assert.equal(await codeOf('שירה'), shira, 'the others keep their codes');
  await sleep(1500);
  assert.equal(await S.evaluate(() => document.body.dataset.screen), 'home', 'Shira is still in');
  assert.equal(await S.evaluate(() => new Promise((ok, no) => fb.watchOrg(oid, ok, no)).then(() => 'read', e => e.code)), 'read', 'Shira still reads her place');
  // a teacher taken off the list and saved loses her code even when the manager leaves the settings right away
  await M.fill('#teachers', 'טל'); await press(M, '#tAdd'); await hideToast(M); await press(M, '#save'); await toastIs(M, 'נשמר');
  await M.waitForSelector('[data-tcode="טל"]');
  await press(M, '#chips [aria-label="הסרת טל"]'); await sheetOpen(M); await M.tap('#sheetOk'); await sheetGone(M); await hideToast(M); await press(M, '#save'); await M.tap('[data-tab="dash"]');
  await until(async () => !Object.values(await M.evaluate(() => fb.getKeys(oid).then(k => k.pc))).includes('טל'), 'her code is gone');
  await M.tap('[data-tab="setup"]'); await screenIs(M, 'setup');
  const N2 = await phone();
  await typed(N2, noga); await toastIs(N2, 'הקוד לא נמצא');
  await N.ctx.close(); await N2.ctx.close(); await S.ctx.close();
});

test('sign-out asks first: dismissing keeps the account', async () => {
  await K.tap('[data-ktab="places"]');
  await press(K, '#out'); await sheetOpen(K); await K.tap('#sheetNo'); await sheetGone(K); await sleep(500);
  assert.equal(await K.evaluate(() => fb.email()), `strict-k-${uniq}@example.com`);
});

test('the officer charts with nothing to show: zeros, no NaN, and no month charts without trips', async () => {
  const E = await phone();
  await signUp(E, `strict-e-${uniq}@example.com`, '#asV'); await screenIs(E, 'kabat');
  await E.tap('[data-ktab="dash"]'); await E.waitForSelector('#toPlaces');
  assert.equal(await E.locator('.ring').count(), 0, 'no charts before there is a place');
  assert.equal(/NaN|undefined/.test(await E.textContent('main')), false, 'no NaN on the empty board');
  await E.tap('[data-ktab="places"]'); await E.tap('#newPlace');
  await E.fill('#placeName', 'מעון ריק'); await E.fill('#placePhone', '050-1112244'); await E.tap('#placeOk');
  await E.waitForSelector('#placeCode'); await E.tap('#placeNo'); await sheetGone(E);
  await E.tap('[data-ktab="rep"]');
  await until(() => E.evaluate(() => !/טוען/.test(document.querySelector('main').textContent)), 'report loads');
  assert.equal(await E.locator('.cc').count(), 0, 'no day chart for an empty month');
  assert.equal(/NaN|undefined/.test(await E.textContent('main')), false, 'no NaN on the empty report');
  await E.tap('[data-ktab="dash"]');
  const one = await until(async () => { const l = await E.locator('.ring').evaluateAll(fs => fs.map(f => f.getAttribute('aria-label'))); return l.length ? l : null; }, 'rings with one place');
  assert.ok(one.every(l => !/NaN|undefined/.test(l)) && !one.some(l => l.startsWith('הגנים והמעונות')), 'one place: no places ring, no NaN: ' + one);
  assert.equal(await overflow(E), 0, 'no sideways scroll');
  await E.ctx.close();
});
test('every screen fits a 320px phone, and the sheet fits too', async () => {
  const t = await small(inv);
  await screenIs(t, 'pick'); await fits(t, 'teacher pick');
  await t.locator('.name', { hasText: 'שירה' }).first().tap(); await screenIs(t, 'home'); await fits(t, 'teacher home');
  await t.evaluate(() => { sendWhatsApp = () => {}; });
  for (const block of ['start', 'end']) {
    const hit = await t.evaluate(block => { const b = document.querySelector('[data-grp]'); b.scrollIntoView({ block }); const r = b.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b; }, block);
    assert.ok(hit, `a class button scrolled to the ${block} is not hidden under the top bar or the bottom dock`);
  }
  await fillOut(t, { grp: 'חצב', dest: 'הגן הבוטני הגדול של העיר ליד המוזיאון', kids: '12' }); await screenIs(t, 'trip'); await fits(t, 'teacher trip');
  await t.fill('#kidsBack', '3'); await t.tap('#back'); await sheetOpen(t); await fits(t, 'short-return sheet');
  const r = await t.evaluate(() => { const b = document.querySelector('#sheetNo').getBoundingClientRect(); return b.bottom <= innerHeight + 1; });
  assert.ok(r, 'both sheet buttons are on the screen');
  await t.tap('#sheetOk'); await screenIs(t, 'done'); await fits(t, 'teacher done');
  await until(async () => (await trips(M, pid)).every(x => x.status !== 'out'), 'short return reached server before closing context');
  await t.ctx.close();
  for (const [email, as, list] of [[`strict-m-${uniq}@example.com`, '#asM', [['dash', '[data-tab="dash"]'], ['hist', '[data-tab="hist"]'], ['setup', '[data-tab="setup"]']]], [`strict-k-${uniq}@example.com`, '#asV', [['kabat', '[data-ktab="dash"]'], ['kabat', '[data-ktab="places"]'], ['kabat', '[data-ktab="rep"]']]]]) {
    const p = await small();
    await screenIs(p, 'welcome'); await fits(p, 'welcome'); await p.tap(as); await screenIs(p, 'login'); await fits(p, 'login');
    await p.fill('#em', email); await p.fill('#pw', 'secret123'); await p.tap('#go');
    await p.waitForFunction(() => !['login', 'welcome', 'loading'].includes(document.body.dataset.screen), null, { timeout: 20000 });
    for (const [s, sel] of list) { await p.tap(sel); await screenIs(p, s); await sleep(600); await fits(p, `${email.split('-')[1]} ${sel}`); }
    await p.ctx.close();
  }
});

test('"save to the home screen": one tap opens Android\'s own install prompt; on iPhone it shows the taps; never once installed', async () => {
  const fake = () => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.__prompted = (window.__prompted || 0) + 1; return Promise.resolve(); }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); dispatchEvent(e); };
  const ctxOf = async (dev, init) => {
    const ctx = await browser.newContext({ ...dev, serviceWorkers: 'block', reducedMotion: 'reduce' });
    if (init) await ctx.addInitScript(init);
    const p = await ctx.newPage();
    p.on('dialog', d => { errors.push('browser dialog: ' + d.message()); d.dismiss(); });
    p.on('pageerror', e => errors.push(e.message));
    await p.goto(BASE); await screenIs(p, 'welcome');
    return Object.assign(p, { ctx });
  };
  // Android: the browser's prompt, one tap, and the button goes once it is installed
  const a = await ctxOf(devices['Pixel 7']);
  await a.evaluate(fake);
  await a.tap('#inst');
  await until(() => a.evaluate(() => window.__prompted === 1), 'the install prompt was shown');
  await toastIs(a, 'נשמר במסך הבית');
  assert.equal(await a.locator('#inst').count(), 0, 'no button after installing');
  assert.equal(await a.locator('.sheet').count(), 0, 'no instructions when the browser prompt was shown');
  await a.ctx.close();
  // Android without a prompt (inside WhatsApp, or dismissed before): the taps, and closing changes nothing
  const b = await ctxOf(devices['Pixel 7']);
  await b.tap('#inst'); await b.waitForSelector('.sheet #instOk');
  assert.match(plain(await b.locator('.sheet').textContent()), /הוספה למסך הבית.*פתיחה ב-Chrome/s);
  await b.keyboard.press('Escape'); await sheetGone(b);
  await screenIs(b, 'welcome');
  await b.ctx.close();
  // iPhone: Safari has no prompt, so the share button and "הוספה למסך הבית"; also on the teacher's screen
  const i = await phone();
  await screenIs(i, 'welcome'); await i.tap('#inst'); await i.waitForSelector('.sheet #instOk');
  assert.match(plain(await i.locator('.sheet').textContent()), /כפתור השיתוף.*הוספה למסך הבית/s);
  await i.tap('#instOk'); await sheetGone(i);
  await i.ctx.close();
  const t = await teacher(inv, 'רינה');
  assert.equal(await t.locator('#inst').count(), 1, 'the teacher sees it on her home screen');
  await t.ctx.close();
  // opened from the home screen icon, or on a computer: no button
  const s = await ctxOf(devices['iPhone 13'], () => Object.defineProperty(navigator, 'standalone', { get: () => true }));
  assert.equal(await s.locator('#inst').count(), 0, 'not inside the installed app');
  await s.ctx.close();
  const d = await ctxOf({ viewport: { width: 1280, height: 800 } });
  assert.equal(await d.locator('#inst').count(), 0, 'not on a computer without an install prompt');
  await d.ctx.close();
});

test('GPS: on a trip her phone sends where the group is; the manager and the officer see it on the map, no teacher reads it, and it is gone on return', async () => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', reducedMotion: 'reduce', geolocation: { latitude: 32.7, longitude: 35.44, accuracy: 15 }, permissions: ['geolocation'] });
  await ctx.route(/ntfy\.sh/, r => r.fulfill({ status: 200, body: '', headers: { 'access-control-allow-origin': '*' } }));
  await ctx.route(/wa\.me|whatsapp/, r => r.fulfill({ body: 'whatsapp', contentType: 'text/html' }));
  const tile = r => r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64') });
  for (const c of [ctx, M.ctx, K.ctx]) await c.route(/tile\.openstreetmap\.org/, tile);
  const G = await ctx.newPage();
  G.on('pageerror', e => errors.push(e.message));
  await G.goto(inv);
  await screenIs(G, 'pick'); await G.locator('.name', { hasText: 'שירה' }).first().tap(); await screenIs(G, 'home');
  await fillOut(G, { grp: 'חצב', dest: 'היער' }); await screenIs(G, 'trip');
  await until(() => G.evaluate(() => /רואים אתכם במפה/.test(document.querySelector('#geo')?.textContent)), 'her phone says it shares the place');
  const tid = await G.evaluate(() => getTrip().id);
  // one listener per phone that stays open, so it reads what the server has now and not a cached copy
  const where = p => p.evaluate(([o, id]) => {
    if (!window.__locs) { window.__locs = new Promise(r => fb.watchLocs(o, l => { window.__locsNow = l; r(); }, e => { window.__locsNow = e.code; r(); })); }
    return window.__locs.then(() => typeof window.__locsNow === 'string' ? window.__locsNow : window.__locsNow.find(x => x.id === id) || null);
  }, [pid, tid]);
  const l0 = await until(() => where(M), 'the place reached the database');
  assert.ok(Math.abs(l0.lat - 32.7) < 1e-4 && Math.abs(l0.lng - 35.44) < 1e-4 && l0.acc === 15, 'where she is');
  await M.tap('[data-tab="dash"]'); await screenIs(M, 'dash');
  await until(() => M.locator('.lmk', { hasText: 'חצב' }).count(), 'on the manager\'s map');
  await M.locator('.lmk', { hasText: 'חצב' }).click();
  assert.match(plain(await M.locator('.lpop').innerText()), /גננת: שירה[\s\S]*היער[\s\S]*המיקום עודכן/);
  assert.doesNotMatch(plain(await M.locator('.lmap').innerText()), /ילד/, 'no children on the map');
  await K.tap('[data-ktab="dash"]'); await screenIs(K, 'kabat');
  await until(() => K.locator('.lmk', { hasText: 'חצב' }).count(), 'on the officer\'s map');
  // she walks on: the new place follows by itself
  await ctx.setGeolocation({ latitude: 32.705, longitude: 35.45, accuracy: 20 });
  await until(async () => (await where(M))?.lat > 32.704, 'the new place', 45000);
  // the rules: no teacher reads where the groups are, nobody writes for another phone's trip, nothing but the place is stored
  // her phone's own copy of what it wrote may come first, from its cache; the server's answer follows it
  const reads = p => p.evaluate(o => new Promise(r => { fb.watchLocs(o, () => {}, e => r(e.code)); setTimeout(() => r('the server let it read'), 8000); }), pid);
  assert.equal(await reads(G), 'permission-denied', 'a teacher never reads the places');
  assert.equal(await reads(T), 'permission-denied');
  const put = (p, extra = {}) => p.evaluate(([o, id, x]) => fb.putLoc(o, id, { lat: 32.7, lng: 35.4, acc: 5, at: Date.now(), uid: fb.user().uid, ...x }).then(() => 'wrote', e => e.code), [pid, tid, extra]);
  assert.equal(await put(T), 'permission-denied', 'not for another phone\'s trip');
  assert.equal(await put(G, { names: ['יוסי'] }), 'permission-denied', 'nothing else is stored');
  assert.equal(await put(G, { lat: 'x' }), 'permission-denied');
  assert.equal(await put(M), 'permission-denied', 'a manager does not write a place either');
  // the trip card and the pin say how fresh the place is
  for (const p of [M, K]) await until(async () => /המיקום עודכן (עכשיו|לפני)/.test(plain(await p.locator('.gc', { hasText: 'היער' }).innerText())) && await p.locator('.lmk:not(.old)', { hasText: 'חצב' }).count(), 'fresh on the card and the pin');
  // her phone stops sending (no signal, or the screen went off): 11 minutes later both boards say since when, in grey
  await ctx.setOffline(true);
  const skip = (p, ms) => p.evaluate(ms => { window.__now ||= Date.now; Date.now = () => window.__now() + ms; render(); }, ms);
  for (const p of [M, K]) {
    await skip(p, 11 * 60000);
    await until(async () => /המיקום לא מתעדכן · מיקום לפני .* \(\d\d:\d\d\)/.test(plain(await p.locator('.gc', { hasText: 'היער' }).innerText())) && await p.locator('.lmk.old', { hasText: 'מיקום לפני' }).count(), 'went quiet: since when, in grey');
    await skip(p, 0);
  }
  await ctx.setOffline(false);
  // back: off the map, and her phone can no longer write it
  await G.tap('#countedAll');
  await G.tap('#back'); await screenIs(G, 'done');
  await until(async () => (await where(M)) === null, 'the place is deleted on return');
  await until(async () => (await M.locator('.lmk').count()) === 0 && (await K.locator('.lmk').count()) === 0, 'off both maps');
  assert.equal(await put(G), 'permission-denied', 'no place after the trip');
  await ctx.close();
});

test('GPS: a phone that does not share its place still reports, and says how to turn it on', async () => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', reducedMotion: 'reduce', permissions: [] });
  await ctx.route(/ntfy\.sh/, r => r.fulfill({ status: 200, body: '', headers: { 'access-control-allow-origin': '*' } }));
  const G = await ctx.newPage();
  G.on('pageerror', e => errors.push(e.message));
  await G.addInitScript(() => { navigator.geolocation.watchPosition = (ok, no) => { setTimeout(() => no({ code: 1 }), 100); return 1; }; });
  await G.goto(inv);
  await screenIs(G, 'pick'); await G.locator('.name', { hasText: 'שירה' }).first().tap(); await screenIs(G, 'home');
  await fillOut(G, { grp: 'חצב', dest: 'המגרש' }); await screenIs(G, 'trip');
  await until(() => G.evaluate(() => /המיקום כבוי/.test(document.querySelector('#geo')?.textContent) && !!document.querySelector('#geoAgain')), 'she is told the place is off');
  await until(async () => (await trips(M, pid)).some(t => t.status === 'out' && t.dest === 'המגרש'), 'the trip is reported all the same');
  await until(() => M.evaluate(() => /עוד אין מיקום מהטלפון של שירה/.test(document.querySelector('main').textContent)), 'the board says her phone sent no place');
  await G.tap('#cancel'); await sheetOpen(G); await G.tap('#sheetOk'); await screenIs(G, 'home');
  await ctx.close();
});

test('no page errors and no browser dialogs', () => { assert.deepEqual(errors, []); });
