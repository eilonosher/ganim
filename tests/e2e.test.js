// Every screen on phones, against the Firebase emulators (npm test): a manager signs up and opens a daycare,
// teachers join by the link, report trips, the board, history, alerts, offline, and who may read or write what.
// ntfy.sh and WhatsApp are mocked. SHOTS=dir saves a screenshot of each step.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const { chromium, devices } = require('playwright-core');

const ROOT = path.join(__dirname, '..');
// 6100-6499: clear of the ports Chrome refuses (6000, 6566, 6665-6669, 6697)
const PORT = 6100 + Math.floor(Math.random() * 400);
const BASE = `http://127.0.0.1:${PORT}/`;
const CHROME = process.env.CHROME || ['/home/ubuntu/.local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const SHOTS = process.env.SHOTS;
const plain = s => String(s).replace(/[\u2066-\u2069]/g, '');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const uniq = Math.random().toString(36).slice(2, 8);
let server, browser;
const errors = [];

before(async () => {
  server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '--directory', ROOT], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch {} await sleep(100); }
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
});
after(async () => { await browser?.close(); server?.kill(); });

async function phone(url = BASE) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', acceptDownloads: true });
  const net = { ntfy: [], sent: [] };
  await ctx.route(/ntfy\.sh/, async r => { const q = r.request(); net.ntfy.push({ method: q.method(), url: q.url(), body: q.postData() }); await r.fulfill({ status: 200, body: '', headers: { 'access-control-allow-origin': '*' } }); });
  await ctx.route(/wa\.me|whatsapp/, r => { net.sent.push(decodeURIComponent(r.request().url())); return r.fulfill({ body: 'whatsapp', contentType: 'text/html' }); });
  const p = await ctx.newPage();
  p.on('dialog', d => d.accept());
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(url);
  return Object.assign(p, { net, ctx });
}
let n = 0;
const shot = (p, name, fullPage = false) => SHOTS ? p.screenshot({ fullPage, path: path.join(SHOTS, String(++n).padStart(2, '0') + '-' + name + '.png') }) : null;
const toastIs = (p, text) => p.waitForFunction(t => !document.querySelector('#toast').hidden && document.querySelector('#toast').textContent.includes(t), text, { timeout: 15000 });
const screenIs = (p, s) => p.waitForFunction(s => document.body.dataset.screen === s, s, { timeout: 20000 });
async function until(fn, what, ms = 20000) { const end = Date.now() + ms; while (Date.now() < end) { const v = await fn(); if (v) return v; await sleep(200); } assert.fail('timed out: ' + what); }
async function signUp(p, email, pass = 'secret123') {
  await screenIs(p, 'welcome'); await p.tap('#asM');
  await screenIs(p, 'login'); await p.tap('#mode');
  await p.fill('#em', email); await p.fill('#pw', pass); await p.tap('#go');
}
async function openDaycare(p, { name, groups = [], teachers, phone = '' }) {
  await screenIs(p, 'orgs'); await p.tap('#new');
  await screenIs(p, 'setup');
  await p.fill('#gan', name);
  for (const [g, a] of groups) { await p.fill('#gName', g); await p.fill('#gAge', a); await p.tap('#gAdd'); }
  for (const t of teachers) { await p.fill('#teachers', t); await p.tap('#tAdd'); }
  if (phone) await p.fill('#phone', phone);
  await p.tap('#save');
  await toastIs(p, 'המעון נפתח');
  await p.waitForSelector('#tcodes [data-tw]');
}
const link = (p, who = 't') => p.evaluate(w => fb.getKeys(oid).then(k => inviteLink(w === 't' ? k.tk : k.mk, w)), who);
async function goOut(p, { grp, dest = 'הספרייה', kids = 12, staff = 2 }) {
  if (grp) await p.locator('[data-grp]', { hasText: grp }).tap();
  await p.fill('#dest', dest); await p.fill('#kids', String(kids)); await p.fill('#staff', String(staff));
  await p.tap('#go');
}
const denied = (p, fn, ...a) => p.evaluate(async ([src, a]) => { try { await eval(src)(...a); return 'allowed'; } catch (e) { return e.code; } }, [fn.toString(), a]);

let M, T, T2, T3, X, K, inv, oid1;
const EMAIL = `manager-${uniq}@example.com`;

test('manager signs up, opens a daycare with gardens and ages, gets one link for the teachers', async () => {
  M = await phone();
  await shot(M, 'welcome');
  await signUp(M, EMAIL);
  await openDaycare(M, { name: 'מעון השקד', groups: [['חצב', '2–3'], ['רימון', '4–5']], teachers: ['רינה', 'דנה'], phone: '050-1234567' });
  await shot(M, 'settings-invite');
  await M.locator('#waV').scrollIntoViewIfNeeded(); await sleep(800); await shot(M, 'settings-kabat-link');
  inv = await link(M);
  oid1 = await M.evaluate(() => oid);
  assert.match(inv, /#j=[a-z0-9]+\.[a-z0-9]{24}$/);
  // each teacher gets her own link and code
  await M.tap('[data-tw]');
  await until(() => M.net.sent.some(u => u.includes('שלום רינה') && u.includes('#j=' + oid1 + '.')), 'her own invite sent on WhatsApp');
  await M.goBack(); await M.waitForSelector('.tabs');
});

test('the manager signs in on another phone with the same email and sees her daycare', async () => {
  const p = await phone();
  await screenIs(p, 'welcome'); await p.tap('#asM');
  await screenIs(p, 'login');
  await p.fill('#em', EMAIL); await p.fill('#pw', 'wrong-pass'); await p.tap('#go');
  await toastIs(p, 'המייל או הסיסמה לא נכונים');
  await p.fill('#pw', 'secret123'); await p.tap('#go');
  await screenIs(p, 'dash');
  await p.waitForSelector('#grpBoard');
  assert.equal(await p.textContent('.dbt b'), 'מעון השקד');
  await p.ctx.close();
});

test('a teacher joins by the link, picks her name, must pick a garden, goes out: WhatsApp and the board', async () => {
  T = await phone(inv);
  await screenIs(T, 'pick');
  await shot(T, 'teacher-pick');
  await T.locator('.name', { hasText: 'רינה' }).tap();
  await screenIs(T, 'home');
  await shot(T, 'teacher-home');
  await goOut(T, {});
  await toastIs(T, 'איזה גן יוצא?');
  await T.goto(inv).catch(() => {}); // reopening the link keeps her name and daycare
  await screenIs(T, 'home');
  await goOut(T, { grp: 'חצב', dest: 'הספרייה', kids: 12 });
  await sheetOk(T);
  await screenIs(T, 'trip');
  assert.equal(await T.locator('#emergencyCall').count(), 0, 'no emergency call before a number is configured');
  await M.evaluate(o => fb.saveOrg(o, { emergency: '972507654321' }), oid1);
  await until(async () => await T.locator('#emergencyCall').getAttribute('href') === 'tel:+972507654321', 'an emergency number added during the trip appears immediately');
  await M.evaluate(o => fb.saveOrg(o, { emergency: '972501112222' }), oid1);
  await until(async () => await T.locator('#emergencyCall').getAttribute('href') === 'tel:+972501112222', 'an emergency number changed during the trip is current');
  // filling in is the whole report: the board has it, and no WhatsApp opened
  await M.tap('[data-tab="dash"]');
  await until(async () => plain(await M.textContent('#grpBoard')).includes('בטיול, 12 ילדים · הספרייה'), 'board shows חצב out');
  assert.equal(T.net.sent.length, 0, 'no WhatsApp opens by itself');
  // a message is optional: one tap, straight to the report number when it is the only one
  await T.tap('#resend');
  await until(() => T.net.sent.length, 'WhatsApp opened');
  const msg = plain(T.net.sent[0]);
  for (const s of ['מעון: מעון השקד', 'גן: חצב (2–3)', 'גננת: רינה', 'יעד: הספרייה', 'ילדים: 12']) assert.ok(msg.includes(s), s + ' in ' + msg);
  assert.ok(msg.startsWith('https://wa.me/972501234567'));
  await T.goBack(); await screenIs(T, 'trip');
  await shot(T, 'teacher-trip');
  assert.ok(plain(await M.textContent('#grpBoard')).includes('רימון (4–5)במעון'));
  await shot(M, 'board-out');
  // the late alert to the manager is scheduled on ntfy for after the return time
  const posted = () => T.net.ntfy.filter(r => r.method === 'POST').map(r => JSON.parse(r.body));
  await until(() => posted().some(a => a.title === 'חצב: קבוצה עוד לא חזרה מהטיול' && a.delay), 'manager alert scheduled: ' + JSON.stringify(posted()));
  const alerts = posted();
  // alerts go through a public relay: no teacher's name, destination or number of children
  assert.ok(alerts.every(a => !/רינה|הספרייה|12/.test((a.title + a.message).replace(/\d{1,2}:\d{2}/g, ''))), JSON.stringify(alerts));
});

test("the manager's change reaches the teachers by itself, without a new link", async () => {
  await M.tap('[data-tab="setup"]'); await screenIs(M, 'setup');
  await M.fill('#teachers', 'מיכל'); await M.tap('#tAdd');
  await M.fill('#phone', '052-7654321');
  await M.tap('#save'); await toastIs(M, 'הגננות יקבלו את השינוי לבד');
  T2 = await phone(inv);
  await screenIs(T2, 'pick');
  await until(async () => (await T2.textContent('.names')).includes('מיכל'), 'new teacher listed');
  // the teacher out on a trip gets the new number live: her "back" message goes there
  await until(() => T.evaluate(() => cfg.phone === '972527654321'), 'phone reached the teacher on a trip');
});

test('back with fewer children: WhatsApp warning, missing-child alert, board and history', async () => {
  await T.fill('#kidsBack', '10');
  await T.tap('#back'); await sheetOk(T);
  await screenIs(T, 'done');
  await sleep(800);
  assert.equal(T.net.sent.length, 1, 'the return opens no WhatsApp by itself');
  await T.tap('#resend');
  await until(() => T.net.sent.length >= 2, 'back message');
  const msg = plain(T.net.sent.at(-1));
  assert.ok(msg.startsWith('https://wa.me/972527654321'), msg);
  assert.ok(msg.includes('יצאו 12 ילדים וחזרו 10'), msg);
  await T.goBack(); await screenIs(T, 'done');
  await until(() => T.net.ntfy.some(r => r.method === 'POST' && JSON.parse(r.body).title === 'חצב: קבוצה חזרה עם פחות ילדים'), 'missing-child alert');
  await until(() => T.net.ntfy.filter(r => r.method === 'DELETE').length >= 2, 'late alerts cancelled');
  await M.tap('[data-tab="dash"]');
  await until(async () => (await M.textContent('.db')).includes('חזרו 10 מתוך 12 ילדים'), 'board shows back with missing');
  await shot(M, 'board-back');
  await M.tap('[data-tab="hist"]'); await screenIs(M, 'hist');
  await M.waitForSelector('#rows');
  const sum = await M.textContent('.sum4');
  assert.ok(sum.includes('1טיולים') && sum.includes('1חזרו עם פחות ילדים'), sum);
  await shot(M, 'history');
  const [dl] = await Promise.all([M.waitForEvent('download'), M.tap('#csv')]);
  const csv = fs.readFileSync(await dl.path(), 'utf8');
  assert.ok(csv.startsWith('\ufeffתאריך,גן,גיל,גננת'), csv);
  assert.ok(plain(csv).includes('חצב,2–3,רינה,הספרייה,12,10,2'), csv);
});

test('cancel removes the trip from the board; it is not in the history', async () => {
  await T.goto(inv).catch(() => {}); await screenIs(T, 'done'); await T.tap('#new');
  await T.evaluate(() => { sendWhatsApp = () => {}; });
  await goOut(T, { grp: 'רימון', dest: 'הפארק', kids: 8 });
  await sheetOk(T);
  await screenIs(T, 'trip');
  await M.tap('[data-tab="dash"]');
  await until(async () => (await M.textContent('#grpBoard')).includes('בטיול, 8 ילדים'), 'רימון out');
  await T.tap('#cancel'); await sheetOk(T); await screenIs(T, 'home');
  await until(async () => !(await M.textContent('#grpBoard')).includes('בטיול'), 'cancelled trip gone');
});

test('no signal: the trip waits on the phone and reaches the board when the signal is back', async () => {
  T3 = await phone(inv);
  await screenIs(T3, 'pick'); await T3.locator('.name', { hasText: 'דנה' }).tap(); await screenIs(T3, 'home');
  await T3.evaluate(() => { sendWhatsApp = () => {}; });
  await T3.ctx.setOffline(true);
  await goOut(T3, { grp: 'רימון', dest: 'החורשה', kids: 9 });
  await sheetOk(T3);
  await screenIs(T3, 'trip');
  await sleep(1500);
  assert.ok(!(await M.textContent('.db')).includes('החורשה'));
  await T3.ctx.setOffline(false);
  await T3.evaluate(() => window.dispatchEvent(new Event('online')));
  await until(async () => (await M.textContent('.db')).includes('החורשה'), 'offline trip reached the board', 30000);
});

test('a second manager joins by invite and sees the same board', async () => {
  const ml = await M.evaluate(() => fb.getKeys(oid).then(k => inviteLink(k.mk, 'm')));
  const p = await phone(ml);
  await screenIs(p, 'login');
  assert.ok((await p.textContent('.body')).includes('קיבלת הזמנה לנהל מעון'));
  assert.equal(await p.textContent('#go'), 'הרשמה');
  await p.fill('#em', `second-${uniq}@example.com`); await p.fill('#pw', 'secret456'); await p.tap('#go');
  await screenIs(p, 'dash');
  await until(async () => (await p.textContent('.db')).includes('החורשה'), 'second manager sees the trip');
  await p.ctx.close();
});

test('rules: another daycare, a teacher and a bad link cannot read or change what is not theirs', async () => {
  X = await phone();
  await signUp(X, `other-${uniq}@example.com`);
  await openDaycare(X, { name: 'מעון אחר', teachers: ['אורה'] });
  // the other manager cannot read daycare 1, its trips or its keys, nor change it
  assert.equal(await X.evaluate(o => fb.watchOrg ? new Promise(r => { const u = fb.watchOrg(o, d => r('read'), e => r(e.code)); }) : null, oid1), 'permission-denied');
  assert.equal(await X.evaluate(o => fb.monthTrips(o, monthOf(Date.now())).then(() => 'read', e => e.code), oid1), 'permission-denied');
  assert.equal(await X.evaluate(o => fb.getKeys(o).then(() => 'read', e => e.code), oid1), 'permission-denied');
  assert.equal(await X.evaluate(o => fb.saveOrg(o, { name: 'נפרץ' }).then(() => 'wrote', e => e.code), oid1), 'permission-denied');
  // a teacher of daycare 1 cannot change the settings, read the keys, or change another teacher's trip
  assert.equal(await T.evaluate(() => fb.saveOrg(oid, { phone: '0500000000' }).then(() => 'wrote', e => e.code)), 'permission-denied');
  assert.equal(await T.evaluate(() => fb.getKeys(oid).then(() => 'read', e => e.code)), 'permission-denied');
  const t3trip = await T3.evaluate(() => getTrip().id);
  assert.equal(await T.evaluate(id => fb.patchTrip(oid, id, { status: 'back', back: 9, at: Date.now() }).then(() => 'wrote', e => e.code), t3trip), 'permission-denied');
  // a finished trip cannot be reopened or rewritten
  const done = await M.evaluate(() => fb.monthTrips(oid, monthOf(Date.now())).then(l => l.find(t => t.status === 'back').id));
  assert.equal(await T.evaluate(id => fb.patchTrip(oid, id, { status: 'out', back: null, at: Date.now() }).then(() => 'wrote', e => e.code), done), 'permission-denied');
  // a made-up key does not join; nothing beyond the listed fields can be stored
  const bad = await phone(BASE + '#j=' + oid1 + '.' + 'x'.repeat(24));
  await until(async () => (await bad.textContent('body')).includes('הקישור לא בתוקף'), 'bad link refused');
  assert.equal(await T.evaluate(() => fb.putTrip(oid, newTripId(), { by: 'רינה', grp: '', age: '', dest: 'x', kids: 1, staff: 1, start: Date.now(), eta: null, r: Date.now(), status: 'out', back: null, at: Date.now(), month: monthOf(Date.now()), uid: fb.user().uid, names: ['יוסי'] }).then(() => 'wrote', e => e.code)), 'permission-denied');
  await bad.ctx.close();
});

test('the security officer (קב"ט) gets links from two places and sees both on one board, read-only', async () => {
  const v1 = await M.evaluate(() => fb.getKeys(oid).then(k => inviteLink(k.vk, 'v')));
  const v2 = await X.evaluate(() => fb.getKeys(oid).then(k => inviteLink(k.vk, 'v')));
  assert.match(v1, /#v=[a-z0-9]+\.[a-z0-9]{24}$/);
  K = await phone(v1);
  await screenIs(K, 'login');
  assert.ok((await K.textContent('.body')).includes('קיבלת קישור ללוח הטיולים'));
  assert.equal(await K.textContent('#go'), 'הרשמה');
  await K.fill('#em', `kabat-${uniq}@example.com`); await K.fill('#pw', 'secret789'); await K.tap('#go');
  await screenIs(K, 'kabat');
  await until(async () => plain(await K.textContent('.db')).includes('מעון השקד'), 'place 1 on the board');
  await K.goto(v2); await screenIs(K, 'kabat');
  await until(async () => { const b = plain(await K.textContent('.db')); return b.includes('מעון השקד') && b.includes('מעון אחר'); }, 'both places on one board');
  // a trip reported now shows on his board by itself
  await T.evaluate(() => { sendWhatsApp = () => {}; LS.set('showDone', null); render(); }); await screenIs(T, 'home');
  await goOut(T, { grp: 'חצב', dest: 'הבריכה', kids: 9 });
  await sheetOk(T);
  await until(async () => plain(await K.textContent('.db')).includes('הבריכה'), 'live trip on the security officer board');
  await K.waitForFunction(() => document.querySelector('#toast').hidden, null, { timeout: 15000 }).catch(() => {});
  await shot(K, 'kabat-board', true);
  // the whole council at a glance: a tile per class, the numbers, filters and a monthly report
  const cols = () => K.evaluate(() => document.querySelector('.cols')?.textContent || '');
  assert.ok(await K.locator('.tile.out').count() >= 1);
  assert.ok(plain(await K.textContent('.kpis')).includes('ילדים בחוץ'));
  await K.fill('#q', 'הבריכה');
  await until(async () => { const b = plain(await cols()); return b.includes('הבריכה') && !b.includes('מעון אחר'); }, 'search finds the trip');
  await K.tap('#fx'); await K.tap('[data-fs="in"]');
  await until(async () => !plain(await cols()).includes('הבריכה'), 'the in-gan filter hides the trip');
  await K.tap('[data-kf="out"]');
  await until(async () => plain(await cols()).includes('הבריכה'), 'the out number filters to trips');
  await K.selectOption('#fp', await X.evaluate(() => oid));
  await until(async () => !plain(await cols()).includes('הבריכה'), 'the place filter');
  await K.tap('#fx');
  await K.tap('[data-ktab="rep"]');
  await until(async () => plain(await K.textContent('.db')).includes('לפי גן או מעון') && plain(await K.textContent('.db')).includes('יעדים נפוצים'), 'monthly report across places');
  await shot(K, 'kabat-report', true);
  await K.tap('[data-ktab="dash"]');
  // he reads, never writes: no settings, keys, trips or member lists
  assert.equal(await K.evaluate(o => fb.saveOrg(o, { phone: '0500000000' }).then(() => 'wrote', e => e.code), oid1), 'permission-denied');
  assert.equal(await K.evaluate(o => fb.getKeys(o).then(() => 'read', e => e.code), oid1), 'permission-denied');
  assert.equal(await K.evaluate(o => fb.putTrip(o, newTripId(), { by: 'רינה', grp: '', age: '', dest: 'x', kids: 1, staff: 1, start: Date.now(), eta: null, r: Date.now(), status: 'out', back: null, at: Date.now(), month: monthOf(Date.now()), uid: fb.user().uid }).then(() => 'wrote', e => e.code), oid1), 'permission-denied');
  const open = await M.evaluate(() => fb.monthTrips(oid, monthOf(Date.now())).then(l => l.find(t => t.status === 'out').id));
  assert.equal(await K.evaluate(([o, id]) => fb.patchTrip(o, id, { status: 'cancel', at: Date.now() }).then(() => 'wrote', e => e.code), [oid1, open]), 'permission-denied');
  // a teacher's or a made-up key does not make anyone a viewer
  const keys = await M.evaluate(() => fb.getKeys(oid));
  const Y = await phone();
  await Y.evaluate(() => fbReady); await Y.evaluate(() => fb.signUp('y-' + Math.random().toString(36).slice(2) + '@example.com', 'secret000'));
  for (const key of [keys.tk, 'z'.repeat(24)]) assert.equal(await Y.evaluate(([o, key]) => fb.join(o, key, 'viewer').then(() => 'joined', e => e.code), [oid1, key]), 'permission-denied');
  await Y.ctx.close();
});

test('the security officer opens a place and gives its manager a code; a new code takes the managers out', async () => {
  await K.tap('[data-ktab="places"]');
  await K.tap('#newPlace');
  await K.fill('#placeName', 'גן הרימון'); await K.fill('#placePhone', '050-1112233'); await K.tap('#placeOk');
  await K.waitForSelector('#placeCode');
  assert.equal((await K.textContent('#placeCode')).trim(), '••••-••••-••••');
  await K.tap('#placeRev');
  const code = (await K.textContent('#placeCode')).trim();
  assert.match(code, /^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/);
  await shot(K, 'kabat-new-place');
  await K.tap('#placeSend');
  await until(() => K.net.sent.some(u => u.includes(code)), 'code sent on WhatsApp');
  await K.goBack(); await screenIs(K, 'kabat');
  const pid = await K.evaluate(() => fb.viewOrgs().then(l => l.find(o => o.name === 'גן הרימון').oid));
  await K.waitForSelector(`[data-crev="${pid}"]`);
  assert.equal((await K.textContent(`[data-code="${pid}"]`)).trim(), '••••-••••-••••');
  await K.tap(`[data-crev="${pid}"]`);
  await until(async () => plain(await K.textContent('.db')).includes(code), 'code on the board');
  // the manager signs up and types the code
  const P = await phone();
  await signUp(P, `rimon-${uniq}@example.com`);
  await screenIs(P, 'orgs');
  await P.fill('#code', 'aaaa-bbbb-cccc'); await P.tap('#codeOk');
  await toastIs(P, 'הקוד לא נכון');
  await P.fill('#code', code.toUpperCase()); await P.tap('#codeOk');
  await screenIs(P, 'setup');
  assert.equal(await P.inputValue('#gan'), 'גן הרימון');
  // the officer already sees the place, and only he lets managers in
  await P.waitForSelector('#tcodes');
  assert.equal(await P.locator('#waV, #waM').count(), 0);
  // the officer sets the number: the manager sees it, cannot change it, and his change reaches her by itself
  assert.equal(await P.inputValue('#phone'), '0501112233');
  assert.ok(await P.locator('#phone').isDisabled());
  assert.equal(await P.evaluate(o => fb.saveOrg(o, { phone: '972500000000' }).then(() => 'wrote', e => e.code), await P.evaluate(() => oid)), 'permission-denied');
  await K.tap(`[data-tel="${pid}"]`); await sheetOk(K, '052-9998877');
  await toastIs(K, 'המספר עודכן');
  await until(() => P.evaluate(() => cfg?.phone === '972529998877'), 'new number reached the manager');
  await until(async () => await P.inputValue('#phone') === '0529998877', 'new number in her settings');
  // the officer can also view and edit the emergency number per facility (manager stays locked out)
  assert.ok(await P.locator('#emergency').isDisabled());
  assert.equal(await P.evaluate(o => fb.saveOrg(o, { emergency: '972500000000' }).then(() => 'wrote', e => e.code), await P.evaluate(() => oid)), 'permission-denied');
  await K.tap(`[data-em-edit="${pid}"]`); await sheetOk(K, '123');
  await toastIs(K, 'מספר החירום לא תקין');
  await K.tap(`[data-em-edit="${pid}"]`); await sheetOk(K, '053-4445566');
  await toastIs(K, 'מספר החירום עודכן');
  assert.equal(plain(await K.textContent(`[data-em="${pid}"]`)), '0534445566');
  await until(() => P.evaluate(() => cfg?.emergency === '972534445566'), 'new emergency number reached the manager');
  await until(async () => await P.inputValue('#emergency') === '0534445566', 'new emergency number in her settings');
  // the manager adds her gans and teachers, each teacher with her own gan
  await P.fill('#gName', 'ניצן'); await P.fill('#gAge', '3–4'); await P.tap('#gAdd');
  await P.fill('#gName', 'שקד'); await P.tap('#gAdd');
  await P.fill('#teachers', 'מיכל'); await P.tap('#tAdd'); await P.fill('#teachers', 'נועה'); await P.tap('#tAdd');
  await P.selectOption('[data-tg="0"]', 'ניצן'); await P.selectOption('[data-tg="1"]', 'שקד');
  await P.fill('#mph', '054-3332211');
  await P.tap('#save'); await toastIs(P, 'נשמר');
  // the teacher's gan is already chosen, and her report goes straight to the officer's number
  const R = await phone(await link(P));
  await screenIs(R, 'pick');
  assert.ok((await R.textContent('.names')).includes('ניצן'));
  await R.locator('.name', { hasText: 'מיכל' }).tap(); await screenIs(R, 'home');
  assert.equal(await R.getAttribute('[data-grp="ניצן"]', 'aria-pressed'), 'true');
  await goOut(R, { dest: 'הגן הבוטני', kids: 15 });
  await sheetOk(R);
  await screenIs(R, 'trip');
  // with both numbers she chooses who gets the optional message: the officer or the manager
  await R.tap('#resend'); await R.waitForSelector('.sheet [data-to="k"]');
  assert.ok(plain(await R.textContent('.sheet')).includes('לקב"ט') && plain(await R.textContent('.sheet')).includes('למנהלת'));
  await R.tap('.sheet [data-to="k"]');
  await until(() => R.net.sent.length, 'WhatsApp opened');
  const m = plain(R.net.sent[0]);
  assert.ok(m.startsWith('https://wa.me/972529998877') && m.includes('גן: ניצן (3–4)'), m);
  await R.goBack(); await screenIs(R, 'trip');
  await R.tap('#resend'); await R.tap('.sheet [data-to="m"]');
  await until(() => R.net.sent.length >= 2, 'WhatsApp to the manager opened');
  assert.ok(R.net.sent[1].startsWith('https://wa.me/972543332211') && plain(R.net.sent[1]).includes('גן: ניצן (3–4)'), R.net.sent[1]);
  await R.goBack(); await screenIs(R, 'trip');
  await K.tap('[data-ktab="dash"]');
  await until(async () => plain(await K.textContent('.db')).includes('ניצן (3–4)בטיול, 15 ילדים · הגן הבוטני'), 'the officer sees which gan is out');
  // the class is late: one tap opens the officer's WhatsApp to the manager's own number, with what happened
  await P.evaluate(async o => { const [t] = (await fb.monthTrips(o, monthOf(Date.now()))).filter(t => t.status === 'out'); await fb.patchTrip(o, t.id, { r: Date.now() - 30 * 60000, at: Date.now() }); }, pid);
  await K.tap(`[data-mwa="${pid}"]`);
  await until(() => K.net.sent.some(u => u.startsWith('https://wa.me/972543332211')), 'WhatsApp to the manager');
  assert.ok(plain(K.net.sent.at(-1)).includes('ניצן (3–4) (מיכל): היו אמורים לחזור'), K.net.sent.at(-1));
  await K.goto(BASE); await screenIs(K, 'kabat');
  await R.ctx.close();
  await K.tap('[data-ktab="places"]');
  await K.waitForSelector(`[data-ph="${pid}"]`); await K.evaluate(p => document.querySelector(`[data-ph="${p}"]`)?.scrollIntoView({ block: "center" }), pid); await sleep(600); await shot(K, 'kabat-number');
  await P.locator('#phone').scrollIntoViewIfNeeded(); await sleep(600); await shot(P, 'manager-number-locked');
  await P.waitForTimeout(900); await shot(P, 'manager-joined-by-code');
  // he takes the managers out: she loses the place, and the old code no longer opens it
  await K.reload(); await screenIs(K, 'kabat');
  await until(async () => plain(await K.textContent('.db')).includes('1 מנהלות'), 'one manager on the board');
  await K.tap(`[data-drop="${pid}"]`); await sheetOk(K);
  await toastIs(K, 'המנהלות הוצאו');
  await toastIs(P, 'אין לך יותר גישה');
  await screenIs(P, 'orgs');
  assert.equal(await P.evaluate(o => fb.getKeys(o).then(() => 'read', e => e.code), pid), 'permission-denied');
  assert.equal(await P.evaluate(o => fb.monthTrips(o, monthOf(Date.now())).then(() => 'read', e => e.code), pid), 'permission-denied');
  assert.equal(await P.evaluate(c => fb.joinCode(c).then(() => 'joined', e => e.code), code.replace(/-/g, '')), 'not-found');
  // a manager cannot take the owner out or change who owns the place
  const Q = await phone();
  await signUp(Q, `rimon2-${uniq}@example.com`);
  const fresh = await K.evaluate(o => fb.getKeys(o).then(k => k.mk), pid);
  await Q.evaluate(c => fb.joinCode(c), fresh);
  assert.equal(await Q.evaluate(o => fb.saveOrg(o, { admins: [fb.user().uid] }).then(() => 'wrote', e => e.code), pid), 'permission-denied');
  assert.equal(await Q.evaluate(o => fb.saveOrg(o, { owner: fb.user().uid }).then(() => 'wrote', e => e.code), pid), 'permission-denied');
  await P.ctx.close(); await Q.ctx.close(); await K.ctx.close();
});

test('a teacher left: the manager disconnects every teacher phone, and the new link brings back the ones who stay', async () => {
  await M.tap('[data-tab="setup"]');
  await M.waitForSelector('#rotT'); await M.tap('#rotT'); await sheetOk(M);
  await toastIs(M, 'הקישור המשותף נסגר');
  await until(async () => (await T.textContent('body')).includes('הגישה לגן הוחלפה'), 'teacher disconnected');
  await shot(T, 'teacher-disconnected');
  const open = await M.evaluate(() => fb.monthTrips(oid, monthOf(Date.now())).then(l => l.find(t => t.status === 'out' && t.dest === 'הבריכה').id));
  assert.equal(await T.evaluate(([o, id]) => fb.patchTrip(o, id, { status: 'cancel', at: Date.now() }).then(() => 'wrote', e => e.code), [oid1, open]), 'permission-denied');
  // the old link no longer joins; the new one does, and her open trip is still there
  const bad = await phone(inv);
  await until(async () => (await bad.textContent('body')).includes('הקישור לא בתוקף'), 'old link refused');
  await bad.ctx.close();
  await T.goto(await link(M));
  await screenIs(T, 'trip');
});

test('no page errors', () => { assert.deepEqual(errors, []); });

// the app asks in its own bottom sheet: confirm it (typing first when it asks for text); no sheet, nothing to do
async function sheetOk(p, fill) {
  const ok = await p.waitForSelector('#sheetOk', { timeout: 500 }).catch(() => null);
  if (!ok) return;
  if (fill != null) await p.fill('#sheetIn', fill);
  await ok.tap();
}
