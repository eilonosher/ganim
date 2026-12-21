// Edge cases on phones, against the Firebase emulators: wrong input everywhere, two officers, many teachers,
// limits, long texts, offline returns, changes while a group is out. ntfy.sh and WhatsApp are mocked.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const { chromium, devices } = require('playwright-core');

const ROOT = path.join(__dirname, '..');
const PORT = 6800 + Math.floor(Math.random() * 800);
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
}
const trips = (p, o) => p.evaluate(o => fb.monthTrips(o || oid, monthOf(Date.now())), o);
async function teacher(inv, name) {
  const t = await phone(inv);
  await screenIs(t, 'pick');
  await t.locator('.name', { hasText: name }).first().tap(); await screenIs(t, 'home');
  await t.evaluate(() => { window.__wa = []; sendWhatsApp = m => window.__wa.push(m); });
  return t;
}

let K, K2, M, inv, pid, code;

test('sign-up: empty, bad email, short password, taken email, wrong password', async () => {
  const p = await phone();
  await screenIs(p, 'welcome'); await p.tap('#asV'); await screenIs(p, 'login'); await p.tap('#mode');
  await p.tap('#go'); await toastIs(p, 'מה המייל?');
  await p.fill('#em', 'not-an-email'); await hideToast(p); await p.tap('#go'); await toastIs(p, 'מה הסיסמה?');
  await p.fill('#pw', 'secret123'); await hideToast(p); await p.tap('#go'); await toastIs(p, 'המייל לא תקין');
  await p.fill('#em', `kabat-${uniq}@example.com`); await p.fill('#pw', '123'); await hideToast(p); await p.tap('#go'); await toastIs(p, 'סיסמה של 6 תווים לפחות');
  await p.fill('#pw', 'secret123'); await hideToast(p); await p.tap('#go');
  await screenIs(p, 'kabat');
  K = p;
  const q = await phone();
  await signUp(q, `kabat-${uniq}@example.com`, '#asV'); await toastIs(q, 'כבר יש חשבון עם המייל הזה');
  await q.tap('#mode'); await q.fill('#pw', 'wrongpass'); await hideToast(q); await q.tap('#go'); await toastIs(q, 'המייל או הסיסמה לא נכונים');
  await q.ctx.close();
});

test('officer opens a place: empty name and bad number are refused; a code with spaces and capitals still works', async () => {
  await K.tap('[data-ktab="places"]'); await K.tap('#newPlace');
  await K.tap('#placeOk'); await toastIs(K, 'מה שם הגן או המעון?');
  await K.fill('#placeName', 'מעון הדקל'); await K.fill('#placePhone', '12'); await hideToast(K); await K.tap('#placeOk'); await toastIs(K, 'מספר הטלפון לא תקין');
  await K.fill('#placePhone', '+972-52-111-2233'); await K.fill('#placeEmergency', '12'); await hideToast(K); await K.tap('#placeOk'); await toastIs(K, 'מספר החירום לא תקין');
  await K.fill('#placeEmergency', '050-7654321'); await hideToast(K); await K.tap('#placeOk');
  await K.waitForSelector('#placeCode');
  await K.tap('#placeRev');
  code = (await K.textContent('#placeCode')).trim();
  pid = await K.evaluate(() => fb.viewOrgs().then(l => l.find(o => o.name === 'מעון הדקל').oid));
  assert.equal(await K.evaluate(o => fb.viewOrgs().then(l => l.find(x => x.oid === o).phone), pid), '972521112233');
  M = await phone();
  await signUp(M, `dekel-${uniq}@example.com`);
  await screenIs(M, 'orgs');
  await M.fill('#code', 'abc'); await M.tap('#codeOk'); await toastIs(M, 'הקוד לא שלם');
  await M.fill('#code', '  ' + code.toUpperCase().replace(/-/g, ' ') + ' '); await hideToast(M); await M.tap('#codeOk');
  await screenIs(M, 'setup');
  assert.equal(await M.inputValue('#gan'), 'מעון הדקל');
});

test('manager settings: no teacher, bad WhatsApp, duplicates, long and hostile names, 100 classes at most', async () => {
  await press(M, '#save'); await toastIs(M, 'מוסיפים לפחות גננת אחת');
  await M.fill('#teachers', 'רות, רות ,  רות'); await press(M, '#tAdd');
  assert.equal(await M.locator('[data-rm]').count(), 1, 'duplicate names are added once');
  await M.fill('#teachers', '<img src=x onerror="window.__x=1">'); await press(M, '#tAdd');
  await M.fill('#teachers', 'א'.repeat(80)); await press(M, '#tAdd');
  await M.fill('#teachers', 'שירה; טל, נגה'); await press(M, '#tAdd');
  await M.fill('#mph', '123'); await hideToast(M); await press(M, '#save'); await toastIs(M, 'מספר הוואטסאפ שלך לא תקין');
  await M.fill('#mph', '');
  // 105 classes typed: only 100 are kept, and they save
  await M.evaluate(() => { for (let i = 1; i <= 105; i++) { $('#gName').value = 'כיתה ' + i; $('#gAge').value = String(2 + i % 4) + '–' + String(3 + i % 4); $('#gAdd').click(); } });
  assert.equal(await M.locator('[data-grm]').count(), 100);
  await M.fill('#gName', 'כיתה 7'); await M.fill('#gAge', '5–6'); await press(M, '#gAdd');
  assert.equal(await M.locator('[data-grm]').count(), 100, 'same class name updates, not duplicates');
  await M.selectOption('[data-tg="0"]', 'כיתה 1'); await M.selectOption('[data-tg="3"]', 'כיתה 1'); await M.selectOption('[data-tg="4"]', 'כיתה 2');
  await hideToast(M); await press(M, '#save'); await toastIs(M, 'נשמר');
  const o = await until(() => M.evaluate(o => fb.viewOrgs ? new Promise(r => fb.watchOrg(o, r)) : null, pid).then(o => o?.groups?.length === 100 && o), 'saved 100 classes');
  assert.equal(o.teachers.length, 6);
  assert.ok(o.teachers.every(t => [...t].length <= 30), 'names cut to 30 letters');
  assert.equal(await M.evaluate(() => window.__x), undefined);
  inv = await link(M);
});

test('teacher input: every wrong value is refused with a clear message', async () => {
  const T = await teacher(inv, 'נגה');
  // no class picked (she has none assigned and there are many)
  await fillOut(T, {}); await toastIs(T, 'איזה גן יוצא?');
  await fillOut(T, { grp: 'כיתה 5', dest: '   ' }); await toastIs(T, 'לאן יוצאים?');
  await fillOut(T, { grp: 'כיתה 5', kids: '0' }); await toastIs(T, 'כמה ילדים יוצאים?');
  await fillOut(T, { grp: 'כיתה 5', kids: '3.5' }); await toastIs(T, 'מספר הילדים צריך להיות מספר שלם');
  await fillOut(T, { grp: 'כיתה 5', kids: '301' }); await toastIs(T, 'מספר הילדים גדול מדי');
  await fillOut(T, { grp: 'כיתה 5', staff: '' }); await toastIs(T, 'כמה אנשי צוות?');
  await fillOut(T, { grp: 'כיתה 5', staff: '999' }); await toastIs(T, 'מספר אנשי הצוות גדול מדי');
  await fillOut(T, { grp: 'כיתה 5', eta: '99:99' }); await toastIs(T, 'שעת החזרה צריכה להיות כמו 15:30');
  assert.equal(await T.evaluate(() => getTrip()), null);
  await T.ctx.close();
});

test('a teacher assigned to a class has it chosen; a hostile name is shown as text; a very long destination still reaches the board', async () => {
  const T = await teacher(inv, 'רות');
  assert.equal(await T.getAttribute('[data-grp="כיתה 1"]', 'aria-pressed'), 'true');
  const X = await teacher(inv, '<img');
  assert.equal(await X.evaluate(() => window.__x), undefined);
  assert.ok((await X.textContent('h1')).includes('<img'));
  await X.ctx.close();
  const long = 'הגן הבוטני הגדול של העיר, ליד המוזיאון החדש, הכניסה מהשער הצפוני ליד החניה של האוטובוסים, ואז שמאלה';
  await fillOut(T, { dest: long, kids: '14' });
  await sheetOk(T);
  await screenIs(T, 'trip');
  assert.equal((await T.inputValue('#dest').catch(() => null)), null, 'she is on the trip screen');
  const got = await until(async () => (await trips(M, pid)).find(t => t.status === 'out' && t.by === 'רות'), 'the long-destination trip reached the database');
  assert.equal(got.dest, long.slice(0, 80));
  await T.tap('#countedAll'); await T.tap('#back'); await screenIs(T, 'done');
  await until(async () => (await trips(M, pid)).find(t => t.id === got.id)?.status === 'back', 'closed long-destination trip');
  await T.ctx.close();
});

test('same class blocks duplicate active trip, different classes out at once, a new teacher adds herself, a reload keeps the trip', async () => {
  // Updated per QA item 2: same class cannot open two concurrent active trips; different classes are allowed.
  const A = await teacher(inv, 'טל'), B = await teacher(inv, 'נגה');
  await fillOut(A, { grp: 'כיתה 2', dest: 'הפארק', kids: '10' }); await sheetOk(A);
  await screenIs(A, 'trip');
  await until(async () => (await trips(M, pid)).some(t => t.status === 'out' && t.grp === 'כיתה 2'), 'A trip active on server');
  // B attempting to open a duplicate trip for the same class (כיתה 2) is blocked
  await fillOut(B, { grp: 'כיתה 2', dest: 'הספרייה', kids: '7' });
  await B.waitForSelector('#goActiveTrip');
  await B.tap('#dupNo');
  await until(async () => (await B.locator('.sheet').count()) === 0, 'dup sheet closed');
  // B CAN open a trip for a different class (כיתה 10)
  await fillOut(B, { grp: 'כיתה 10', dest: 'הספרייה', kids: '7' }); await sheetOk(B);
  await screenIs(B, 'trip');
  const N = await phone(inv);
  await screenIs(N, 'pick'); await N.tap('#add');
  await N.tap('#addOk'); await toastIs(N, 'מה השם שלך?');
  await N.fill('#newName', '  מאיה   כהן '); await N.tap('#addOk'); await screenIs(N, 'home');
  assert.equal(await N.textContent('h1'), 'מאיה כהן');
  await N.evaluate(() => { sendWhatsApp = () => {}; });
  await fillOut(N, { grp: 'כיתה 11', dest: 'הבריכה', kids: '5' }); await sheetOk(N);
  await screenIs(N, 'trip');
  await N.reload(); await screenIs(N, 'trip');
  assert.equal(await N.textContent('.dest'), 'הבריכה');
  // the manager's board: three groups out, 22 children
  await M.tap('[data-tab="dash"]'); await screenIs(M, 'dash');
  await until(async () => { const b = plain(await M.textContent('.db')); return b.includes('הפארק') && b.includes('הספרייה') && b.includes('הבריכה'); }, 'three trips on the board');
  // return values: empty, more than went out, none
  await A.fill('#kidsBack', ''); await hideToast(A); await A.tap('#back'); await sheetOk(A); await toastIs(A, 'כמה ילדים חזרו?');
  await A.fill('#kidsBack', '11'); await A.tap('#back'); await sheetOk(A); await screenIs(A, 'done');
  await A.tap('#resend');
  await until(() => A.evaluate(() => (window.__wa.at(-1) || '').includes('יצאו 10 ילדים וחזרו 11')), 'the return message warns about one child too many');
  await B.fill('#kidsBack', '0'); await B.tap('#back'); await sheetOk(B); await screenIs(B, 'done');
  await until(async () => plain(await M.textContent('.db')).includes('חזרו 0 מתוך 7'), 'back with no children is an alert');
  await Promise.all([A.ctx.close(), B.ctx.close()]);
  globalThis.N = N;
});

test('a return without signal reaches the board when the signal is back', async () => {
  const N = globalThis.N;
  await N.ctx.setOffline(true);
  await N.fill('#kidsBack', '5'); await N.tap('#back'); await sheetOk(N); await screenIs(N, 'done');
  await sleep(1500);
  assert.ok((await trips(M, pid)).find(t => t.dest === 'הבריכה').status === 'out', 'still out while offline');
  await N.ctx.setOffline(false);
  await N.evaluate(() => window.dispatchEvent(new Event('online')));
  await until(async () => (await trips(M, pid)).find(t => t.dest === 'הבריכה').status === 'back', 'return arrived after the signal');
  await N.ctx.close();
});

test('the manager removes a class and a teacher while they are out: the trip stays on the board and can be closed', async () => {
  const T = await teacher(inv, 'טל');
  await T.evaluate(() => { LS.set('showDone', null); render(); });
  await fillOut(T, { grp: 'כיתה 2', dest: 'החווה', kids: '9' }); await sheetOk(T); await screenIs(T, 'trip');
  await M.tap('[data-tab="setup"]'); await screenIs(M, 'setup');
  await M.evaluate(() => { [...document.querySelectorAll('[data-grm]')].find(b => b.getAttribute('aria-label') === 'הסרת כיתה 2').click(); [...document.querySelectorAll('[data-rm]')].find(b => b.getAttribute('aria-label') === 'הסרת טל').click(); });
  await sheetOk(M);
  await hideToast(M); await press(M, '#save'); await toastIs(M, 'נשמר');
  await until(() => T.evaluate(() => !cfg.teachers.includes('טל')), 'the change reached her phone');
  assert.equal(await T.evaluate(() => document.body.dataset.screen), 'trip');
  await M.tap('[data-tab="dash"]');
  await until(async () => plain(await M.textContent('.db')).includes('החווה'), 'the trip of a removed class is still on the board');
  await T.fill('#kidsBack', '9'); await T.tap('#back'); await sheetOk(T); await screenIs(T, 'done');
  await until(async () => (await trips(M, pid)).find(t => t.dest === 'החווה').status === 'back', 'closed');
  // after she is done she is asked who she is again, and can add herself back
  await T.tap('#new'); await screenIs(T, 'pick');
  await T.ctx.close();
});

test('the officer changes the report number while a teacher has no signal: she gets it when the signal is back', async () => {
  const T = await teacher(inv, 'רות');
  await T.ctx.setOffline(true);
    await K.goto(BASE); await screenIs(K, 'kabat'); await K.tap('[data-ktab="places"]');
  await K.tap(`[data-tel="${pid}"]`); await sheetOk(K, '053-4445566'); await toastIs(K, 'המספר עודכן');
  await sleep(1000);
  assert.equal(await T.evaluate(() => cfg.phone), '972521112233');
  await T.ctx.setOffline(false);
  await until(() => T.evaluate(() => cfg.phone === '972534445566'), 'the new number after the signal');
  await T.ctx.close();
});

test('two officers: each sees only his places, cannot read the other, and one phone switching officers shows no leftovers', async () => {
  K2 = await phone();
  await signUp(K2, `kabat2-${uniq}@example.com`, '#asV');
  await screenIs(K2, 'kabat');
  await K2.tap('[data-ktab="places"]'); await K2.tap('#newPlace');
  await K2.fill('#placeName', 'גן הזית'); await K2.tap('#placeOk'); await K2.waitForSelector('#placeCode');
  await K2.goto(BASE); await screenIs(K2, 'kabat');
  const b2 = plain(await K2.textContent('.db'));
  assert.ok(!b2.includes('מעון הדקל'), 'officer 2 does not see officer 1');
  for (const fn of [o => fb.getKeys(o), o => fb.monthTrips(o, monthOf(Date.now())), o => new Promise((r, j) => fb.watchOrg(o, r, j))])
    assert.equal(await K2.evaluate(([src, o]) => eval(src)(o).then(() => 'read', e => e.code), [fn.toString(), pid]), 'permission-denied');
  // the same phone: officer 1 signs out, officer 2 signs in
  await K.tap('[data-ktab="dash"]');
  await K.evaluate(() => fb.signOut()); await K.evaluate(() => { setRole('viewer'); render(); });
  await screenIs(K, 'login');
  await K.fill('#em', `kabat2-${uniq}@example.com`); await K.fill('#pw', 'secret123'); await K.tap('#go');
  await screenIs(K, 'kabat');
  await until(async () => plain(await K.textContent('.db')).includes('גן הזית'), 'officer 2 places');
  assert.ok(!plain(await K.textContent('.db')).includes('מעון הדקל'), 'no leftovers of officer 1');
  await K.tap('[data-ktab="rep"]');
  await sleep(1500);
  assert.ok(!plain(await K.textContent('.db')).includes('מעון הדקל'), 'no leftovers in the reports');
  await K2.ctx.close();
});

test('a trip still open since yesterday shows as late on the board', async () => {
  const T = await teacher(inv, 'שירה');
  await T.evaluate(() => { LS.set('showDone', null); render(); });
  await fillOut(T, { grp: 'כיתה 1', dest: 'טיול לילה', kids: '6' }); await sheetOk(T); await screenIs(T, 'trip');
  const id = await T.evaluate(() => getTrip().id);
  await until(async () => (await trips(M, pid)).some(t => t.id === id), 'trip saved');
  await M.evaluate(([o, id]) => fb.patchTrip(o, id, { r: Date.now() - 20 * 3600000, at: Date.now() }), [pid, id]);
  await M.reload(); await screenIs(M, 'dash');
  await until(async () => plain(await M.textContent('.db')).includes('טיול לילה') && (await M.locator('.gc.late').count()) > 0, 'late card');
  await T.fill('#kidsBack', '6'); await T.tap('#back'); await sheetOk(T); await screenIs(T, 'done');
  await T.ctx.close();
});

test('no page errors', () => { assert.deepEqual(errors, []); });

// the app asks in its own bottom sheet: confirm it (typing first when it asks for text); no sheet, nothing to do
async function sheetOk(p, fill) {
  const ok = await p.waitForSelector('#sheetOk', { timeout: 500 }).catch(() => null);
  if (!ok) return;
  if (fill != null) await p.fill('#sheetIn', fill);
  await ok.tap();
}
