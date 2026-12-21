// Deeper checks against the Firebase emulators: ~70 forbidden moves by every role, a teacher who opens another
// place's link mid-trip, a trip across midnight and the end of a month, and an officer with 30 places.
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
const sleep = ms => new Promise(r => setTimeout(r, ms));
const uniq = Math.random().toString(36).slice(2, 8);
const TZ = 'Asia/Jerusalem';
let server, browser;
const errors = [];

before(async () => {
  server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '--directory', ROOT], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch {} await sleep(100); }
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
});
after(async () => { await browser?.close(); server?.kill(); });

async function phone(url = BASE, { time, viewport } = {}) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], ...(viewport ? { viewport } : {}), timezoneId: TZ, serviceWorkers: 'block', reducedMotion: 'reduce' });
  if (time) await ctx.clock.install({ time });
  await ctx.route(/ntfy\.sh/, r => r.fulfill({ status: 200, body: '', headers: { 'access-control-allow-origin': '*' } }));
  await ctx.route(/wa\.me|whatsapp/, r => r.fulfill({ body: 'whatsapp', contentType: 'text/html' }));
  const p = await ctx.newPage();
  p.on('dialog', d => d.accept());
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(url);
  return Object.assign(p, { ctx });
}
// a page that talks to Firestore directly, as an attacker with the app's own SDK would
async function actor(email) {
  const p = await phone();
  await p.waitForFunction(() => typeof fb !== 'undefined' && !!fb, null, { timeout: 20000 });
  await p.evaluate(async () => {
    const B = 'https://www.gstatic.com/firebasejs/10.12.2/';
    const [A, F] = await Promise.all([import(B + 'firebase-app.js'), import(B + 'firebase-firestore.js')]);
    window.__F = F; window.__db = F.getFirestore(A.getApp());
    window.__doc = (...s) => F.doc(window.__db, ...s);
    window.__trip = (o = {}) => ({ by: 'רינה', grp: '', age: '', dest: 'גינה', kids: 5, staff: 1, start: Date.now(), eta: null, r: Date.now() + 3600000, status: 'out', back: null, at: Date.now(), month: monthOf(Date.now()), uid: fb.user().uid, ...o });
    window.__org = (admins, o = {}) => ({ name: 'x', phone: '', ch: '', remind: 120, groups: [], teachers: [], admins, nt: 'gan' + 'a'.repeat(24), createdAt: Date.now(), u: Date.now(), ...o });
  });
  if (email) await p.evaluate(e => fb.signUp(e, 'secret123'), email);
  return p;
}
const runFull = (p, fn, ...a) => p.evaluate(async ([src, a]) => { try { await eval(src)(a.length > 1 ? a : a[0]); return { got: 'ok' }; } catch (e) { return { got: e?.code || String(e), msg: String(e?.message || e).slice(0, 300) }; } }, [fn.toString(), a]);
const run = async (...x) => (await runFull(...x)).got;
const toastIs = (p, text) => p.waitForFunction(t => !document.querySelector('#toast').hidden && document.querySelector('#toast').textContent.includes(t), text, { timeout: 15000 });
const screenIs = (p, s) => p.waitForFunction(s => document.body.dataset.screen === s, s, { timeout: 20000 });
async function until(fn, what, ms = 20000) { const end = Date.now() + ms; while (Date.now() < end) { const v = await fn(); if (v) return v; await sleep(200); } assert.fail('timed out: ' + what); }
const hideToast = p => p.evaluate(() => { document.querySelector('#toast').hidden = true; });
const overflow = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const tripDoc = (p, o, id) => p.evaluate(([o, id]) => __F.getDoc(__doc('orgs', o, 'trips', id)).then(s => s.data()), [o, id]);
async function teacher(inv, name, opts) {
  const t = await phone(inv, opts);
  await screenIs(t, 'pick');
  await t.locator('.name', { hasText: name }).first().tap(); await screenIs(t, 'home');
  await t.evaluate(() => { window.__wa = []; sendWhatsApp = m => window.__wa.push(m); });
  return t;
}
async function fillOut(p, { dest = 'הספרייה', kids = '12', staff = '2', eta = '' }) {
  await p.fill('#dest', dest); await p.fill('#kids', String(kids)); await p.fill('#staff', String(staff)); await p.fill('#eta', eta);
  await hideToast(p); await p.tap('#go');
}
// a local wall-clock time in Israel, as ms
function israel(y, mo, d, h, mi) {
  const g = Date.UTC(y, mo, d, h, mi);
  const s = new Date(g).toLocaleString('sv-SE', { timeZone: TZ });
  return g - (Date.parse(s.replace(' ', 'T') + 'Z') - g);
}

test('every role tries what it must not do, and can still do its own job', { timeout: 240000 }, async () => {
  const O = await actor(`o-${uniq}@example.com`), M = await actor(`m-${uniq}@example.com`), M2 = await actor(`m2-${uniq}@example.com`);
  const V = await actor(`v-${uniq}@example.com`), V2 = await actor(`v2-${uniq}@example.com`), S = await actor(`s-${uniq}@example.com`), T = await actor(), T2 = await actor(), U = await actor();
  const P = await O.evaluate(() => fb.createOrg({ name: 'גן הבדיקה', phone: '972501112233', ch: '', remind: 120, groups: [{ n: 'חצב', a: '3-4' }], teachers: ['רינה'] }, true));
  const K = await O.evaluate(o => fb.getKeys(o), P);
  const uid = async p => p.evaluate(() => fb.user().uid);
  const [oU, sU] = [await uid(O), await uid(S)];
  await M.evaluate(c => fb.joinCode(c), K.mk);
  await V.evaluate(([o, k]) => fb.join(o, k, 'viewer'), [P, K.vk]);
  await V2.evaluate(([o, k]) => fb.join(o, k, 'viewer'), [P, K.vk]);
  for (const t of [T, T2]) await t.evaluate(async ([o, k]) => { await fb.anon(); await fb.join(o, k, 'teacher'); }, [P, K.tk]);
  const tid = await T.evaluate(async o => { const id = newTripId(); await fb.putTrip(o, id, __trip()); return id; }, P);
  const tid2 = await T.evaluate(async o => { const id = newTripId(); await fb.putTrip(o, id, __trip()); return id; }, P);
  const res = [];
  const check = async (who, name, want, fn, ...a) => { const { got, msg } = await runFull(who, fn, ...a); res.push({ name, want, got, ...(got !== want && msg ? { msg } : {}) }); };
  const NO = 'permission-denied';

  // the officer's manager
  await check(M, 'manager changes the report number of an officer place', NO, o => fb.saveOrg(o, { phone: '972509999999' }), P);
  await check(M, 'manager changes the emergency number of an officer place', NO, o => fb.saveOrg(o, { emergency: '972509999999' }), P);
  await check(M, 'manager switches the alerts channel', NO, o => fb.saveOrg(o, { ch: 'sms' }), P);
  await check(M, 'manager removes the officer from the admins', NO, o => fb.saveOrg(o, { admins: [fb.user().uid] }), P);
  await check(M, 'manager makes herself owner', NO, o => fb.saveOrg(o, { owner: fb.user().uid }), P);
  await check(M, 'manager lets a stranger in without the officer code', NO, async ([o, s]) => { const d = (await __F.getDoc(__doc('orgs', o))).data(); await fb.saveOrg(o, { admins: [...d.admins, s] }); }, P, sU);
  await check(M, 'manager adds a stranger as a viewer', NO, async ([o, s]) => { const d = (await __F.getDoc(__doc('orgs', o))).data(); await fb.saveOrg(o, { viewers: [...d.viewers, s] }); }, P, sU);
  await check(M, 'manager deletes a trip from the history', NO, ([o, id]) => __F.deleteDoc(__doc('orgs', o, 'trips', id)), P, tid);
  await check(M, 'manager rewrites who went out', NO, ([o, id]) => fb.patchTrip(o, id, { by: 'מישהי אחרת' }), P, tid);
  await check(M, 'manager rewrites when it started', NO, ([o, id]) => fb.patchTrip(o, id, { start: Date.now() - 86400000 }), P, tid);
  await check(M, 'manager renames the place', 'ok', o => fb.saveOrg(o, { name: 'גן הבדיקה 2' }), P);
  await check(M, 'manager sets her own WhatsApp', 'ok', o => fb.saveOrg(o, { mph: '972521234567' }), P);
  await check(M, 'manager reads the keys', 'ok', o => fb.getKeys(o), P);
  await check(M, 'manager corrects the kids count of an open trip', 'ok', ([o, id]) => fb.patchTrip(o, id, { kids: 6, at: Date.now() }), P, tid);

  // an officer who only watches
  await check(V, 'viewer renames the place', NO, o => fb.saveOrg(o, { name: 'פרוץ' }), P);
  await check(V, 'viewer reports a trip', NO, o => fb.putTrip(o, newTripId(), __trip()), P);
  await check(V, 'viewer closes a trip', NO, ([o, id]) => fb.patchTrip(o, id, { status: 'back', back: 5, at: Date.now() }), P, tid);
  await check(V, 'viewer deletes a trip', NO, ([o, id]) => __F.deleteDoc(__doc('orgs', o, 'trips', id)), P, tid);
  await check(V, 'viewer reads the keys', NO, o => fb.getKeys(o), P);
  await check(V, 'viewer lists the members', NO, o => __F.getDocs(__F.collection(__db, 'orgs', o, 'members')), P);
  await check(V, 'viewer adds herself as a manager', NO, async o => { const d = (await __F.getDoc(__doc('orgs', o))).data(); await fb.saveOrg(o, { admins: [...d.admins, fb.user().uid] }); }, P);
  await check(V2, 'viewer joins as a manager with the viewer key', NO, ([o, k]) => fb.join(o, k, 'manager'), P, K.vk);
  await check(V, 'viewer reads the place', 'ok', o => __F.getDoc(__doc('orgs', o)), P);
  await check(V, 'viewer reads the trips', 'ok', o => fb.monthTrips(o, monthOf(Date.now())), P);

  // a teacher
  const bad = { 'for someone else': { uid: 'someone' }, 'already back': { status: 'back', back: 5 }, 'with 0 kids': { kids: 0 }, 'with 301 kids': { kids: 301 },
    'with 2.5 kids': { kids: 2.5 }, 'with 0 staff': { staff: 0 }, 'with kids as text': { kids: '5' }, 'without a destination': { dest: '' }, 'with an 81-letter destination': { dest: 'א'.repeat(81) },
    'started in 1990': { start: 631152000000 }, 'with a bad month': { month: 'abc' }, 'with an extra field': { x: 1 }, 'with a 41-letter name': { by: 'א'.repeat(41) } };
  for (const [k, v] of Object.entries(bad)) await check(T, `teacher reports a trip ${k}`, NO, ([o, v]) => fb.putTrip(o, newTripId(), __trip(v)), P, v);
  await check(T, 'teacher reports a trip with a bad id', NO, o => fb.putTrip(o, 'BAD-ID!', __trip()), P);
  await check(T, 'teacher changes who went out', NO, ([o, id]) => fb.patchTrip(o, id, { by: 'אחרת' }), P, tid);
  await check(T, 'teacher changes the start', NO, ([o, id]) => fb.patchTrip(o, id, { start: Date.now() - 3600000 }), P, tid);
  await check(T, 'teacher sets an unknown status', NO, ([o, id]) => fb.patchTrip(o, id, { status: 'gone', at: Date.now() }), P, tid);
  await check(T, 'teacher sets a return count while still out', NO, ([o, id]) => fb.patchTrip(o, id, { back: 3, at: Date.now() }), P, tid);
  await check(T, 'teacher deletes her trip', NO, ([o, id]) => __F.deleteDoc(__doc('orgs', o, 'trips', id)), P, tid);
  await check(T, 'teacher edits the place', NO, o => fb.saveOrg(o, { teachers: ['רינה', 'פורצת'] }), P);
  await check(T, 'teacher reads the keys', NO, o => fb.getKeys(o), P);
  await check(T, 'teacher lists the members', NO, o => __F.getDocs(__F.collection(__db, 'orgs', o, 'members')), P);
  await check(T, 'teacher opens a place', NO, () => __F.setDoc(__doc('orgs', 'zz' + newTripId()), __org([fb.user().uid])));
  await check(T2, 'teacher joins as a manager with her link key', NO, ([o, k]) => fb.join(o, k, 'manager'), P, K.tk);
  await check(T2, 'teacher joins as a viewer with her link key', NO, ([o, k]) => fb.join(o, k, 'viewer'), P, K.tk);
  await check(T, 'teacher writes a member for another phone', NO, ([o, k]) => __F.setDoc(__doc('orgs', o, 'members', 'otherphone'), { role: 'teacher', key: k, at: Date.now() }), P, K.tk);
  await check(T, 'teacher reads the place', 'ok', o => __F.getDoc(__doc('orgs', o)), P);
  await check(T, 'teacher corrects the destination', 'ok', ([o, id]) => fb.patchTrip(o, id, { dest: 'גן החיות', at: Date.now() }), P, tid);
  await check(T, 'teacher cancels a trip', 'ok', ([o, id]) => fb.patchTrip(o, id, { status: 'cancel', at: Date.now() }), P, tid2);
  await check(T, 'teacher turns a cancelled trip into a return', NO, ([o, id]) => fb.patchTrip(o, id, { status: 'back', back: 5, at: Date.now() }), P, tid2);
  await check(T, 'teacher reopens a cancelled trip', NO, ([o, id]) => fb.patchTrip(o, id, { status: 'out', at: Date.now() }), P, tid2);
  await check(T, 'teacher returns', 'ok', ([o, id]) => fb.patchTrip(o, id, { status: 'back', back: 5, at: Date.now() }), P, tid);
  await check(T, 'teacher changes the count after the return', NO, ([o, id]) => fb.patchTrip(o, id, { back: 6, at: Date.now() }), P, tid);
  await check(T, 'teacher reopens a closed trip', NO, ([o, id]) => fb.patchTrip(o, id, { status: 'out', back: null, at: Date.now() }), P, tid);
  // each teacher's own code lets in only her, only under her name, only into her place
  const pc = await O.evaluate(o => fb.teacherCodes(o, ['רינה', 'דנה']).then(Object.fromEntries), P);
  await check(S, 'stranger joins with a made-up personal code', NO, o => fb.join(o, 'abcdefgh', 'teacher', 'רינה'), P);
  await check(S, 'stranger joins with Rina\'s code under another name', NO, ([o, c]) => fb.join(o, c, 'teacher', 'דנה'), P, pc['רינה']);
  await check(S, 'stranger joins with Rina\'s code and no name', NO, ([o, c]) => fb.join(o, c, 'teacher'), P, pc['רינה']);
  await check(S, 'stranger maps a made-up code to the place', NO, o => __F.setDoc(__doc('tcodes', 'qqqqqqqq'), { oid: o, n: 'רינה' }), P);
  await check(T, 'teacher writes herself a personal code', NO, o => __F.updateDoc(__doc('orgs', o, 'keys', 'k'), { pc: { zzzzzzzz: 'פורצת' } }), P);
  await check(T, 'teacher deletes Dana\'s code', NO, c => __F.deleteDoc(__doc('tcodes', c)), pc['דנה']);

  // a stranger with an account, and a phone that never signed in
  await check(S, 'stranger reads the place', NO, o => __F.getDoc(__doc('orgs', o)), P);
  await check(S, 'stranger reads the trips', NO, o => fb.monthTrips(o, monthOf(Date.now())), P);
  await check(S, 'stranger reads the keys', NO, o => fb.getKeys(o), P);
  await check(S, 'stranger lists every place', NO, () => __F.getDocs(__F.collection(__db, 'orgs')));
  await check(S, 'stranger lists the places she manages (none)', 'ok', () => fb.myOrgs());
  await check(S, 'stranger opens a place with two admins', NO, o => __F.setDoc(__doc('orgs', 'zz' + newTripId()), __org([fb.user().uid, o])), oU);
  await check(S, 'stranger opens a place owned by the officer', NO, o => __F.setDoc(__doc('orgs', 'zz' + newTripId()), __org([fb.user().uid], { owner: o, viewers: [o] })), oU);
  await check(S, 'stranger opens a place with a bad id', NO, () => __F.setDoc(__doc('orgs', 'BAD!'), __org([fb.user().uid])));
  await check(S, 'stranger opens a place that a viewer watches without an owner', NO, () => __F.setDoc(__doc('orgs', 'zz' + newTripId()), __org([fb.user().uid], { viewers: [fb.user().uid] })));
  await check(S, 'stranger makes a code that leads to the place', NO, o => __F.setDoc(__doc('codes', 'zzzzzzzz'), { oid: o }), P);
  await check(S, 'stranger joins as a manager with a made-up key', NO, o => fb.join(o, 'madeupkey123', 'manager'), P);
  await check(S, 'stranger adds herself to the admins', NO, o => __F.updateDoc(__doc('orgs', o), { admins: ['x', fb.user().uid] }), P);
  await check(S, 'stranger reports a trip', NO, o => fb.putTrip(o, newTripId(), __trip()), P);
  await check(S, 'stranger joins with a wrong code', 'not-found', () => fb.joinCode('wrongcode1'));
  await check(S, 'stranger opens her own place', 'ok', () => fb.createOrg({ name: 'שלי', phone: '', ch: '', remind: 120, groups: [], teachers: [] }));
  await check(U, 'signed-out phone reads the place', NO, o => __F.getDoc(__doc('orgs', o)), P);
  await check(U, 'signed-out phone reads a code', NO, c => __F.getDoc(__doc('codes', c)), K.mk);

  // the officer takes the managers out and disconnects the teachers
  const mk2 = await O.evaluate(o => fb.dropManagers(o), P);
  await O.evaluate(o => fb.kickTeachers(o), P);
  await check(M, 'removed manager reads the place', NO, o => __F.getDoc(__doc('orgs', o)), P);
  await check(M, 'removed manager reads the trips', NO, o => fb.monthTrips(o, monthOf(Date.now())), P);
  await check(M, 'removed manager edits the place', NO, o => fb.saveOrg(o, { name: 'נקמה' }), P);
  await check(M, 'removed manager uses the old code again', 'not-found', c => fb.joinCode(c), K.mk);
  await check(M, 'removed manager re-adds herself', NO, o => __F.updateDoc(__doc('orgs', o), { admins: ['x', fb.user().uid] }), P);
  await check(T, 'disconnected teacher reports a trip', NO, o => fb.putTrip(o, newTripId(), __trip()), P);
  await check(T, 'disconnected teacher reads the place', NO, o => __F.getDoc(__doc('orgs', o)), P);
  await check(T, 'disconnected teacher uses the old link again', NO, async ([o, k]) => { await fb.join(o, k, 'teacher'); await __F.getDoc(__doc('orgs', o)); }, P, K.tk);
  await check(V, 'viewer still watches after the managers left', 'ok', o => fb.monthTrips(o, monthOf(Date.now())), P);
  await check(M2, 'a new manager joins with the new code', 'ok', c => fb.joinCode(c), mk2);
  await check(O, 'officer changes the report number', 'ok', o => fb.saveOrg(o, { phone: '972509999999' }), P);
  await check(O, 'officer reads the history', 'ok', o => fb.monthTrips(o, monthOf(Date.now())), P);

  const wrong = res.filter(r => r.got !== r.want);
  console.log(`# ${res.length - wrong.length}/${res.length} moves behaved`);
  assert.deepEqual(wrong, []);
});

test('a teacher opens another place\'s link in the middle of a trip, and the return still reaches the first place', { timeout: 120000 }, async () => {
  const M = await actor(`mm-${uniq}@example.com`);
  const [A, B] = await M.evaluate(async () => Promise.all(['גן אלון', 'גן ברוש'].map(n => fb.createOrg({ name: n, phone: '972501112233', ch: '', remind: 120, groups: [], teachers: ['רינה'] }))));
  const inv = async o => BASE + '#j=' + o + '.' + (await M.evaluate(o => fb.getKeys(o), o)).tk;
  const t = await teacher(await inv(A), 'רינה', { viewport: { width: 320, height: 640 } });
  assert.ok(await overflow(t) <= 0, 'home fits a 320px phone');
  await fillOut(t, { dest: 'החורשה', kids: 9 });
  await sheetOk(t);
  await screenIs(t, 'trip');
  assert.ok(await overflow(t) <= 0, 'trip screen fits a 320px phone');
  const id = await t.evaluate(() => getTrip().id);
  await until(async () => (await tripDoc(M, A, id))?.status === 'out', 'trip reached place A');
  await t.goto(await inv(B));
  await toastIs(t, 'קודם מסמנים שחזרתם'); await screenIs(t, 'trip');
  await t.reload(); await screenIs(t, 'trip');
  assert.equal(await t.evaluate(() => oid), A, 'stays in place A while the trip is open');
  await t.evaluate(() => { window.__wa = []; sendWhatsApp = m => window.__wa.push(m); });
  await t.fill('#kidsBack', '9'); await hideToast(t); await t.tap('#back'); await sheetOk(t);
  await until(async () => (await tripDoc(M, A, id))?.status === 'back', 'the return reached place A');
  await until(async () => await t.evaluate(() => oid) === B && await t.evaluate(() => document.body.dataset.screen) === 'pick', 'then the new link opens');
  assert.equal(await run(M, ([o, id]) => __F.getDoc(__doc('orgs', o, 'trips', id)).then(s => { if (s.exists()) throw new Error('in B'); }), B, id), 'ok', 'nothing written to place B');
});

test('a trip that leaves at 23:40 on the last day of the month and comes back after midnight', { timeout: 120000 }, async () => {
  const now = new Date(), [y, mo] = new Date(now.toLocaleString('sv-SE', { timeZone: TZ }).replace(' ', 'T')).toISOString().slice(0, 7).split('-').map(Number);
  const t0 = israel(y, mo - 1, 0, 23, 40), prev = new Date(Date.UTC(y, mo - 1, 0)).toISOString().slice(0, 7), cur = `${y}-${String(mo).padStart(2, '0')}`;
  const M = await actor(`mn-${uniq}@example.com`);
  const P = await M.evaluate(() => fb.createOrg({ name: 'גן לילה', phone: '972501112233', ch: '', remind: 120, groups: [], teachers: ['רינה'] }));
  const t = await teacher(BASE + '#j=' + P + '.' + (await M.evaluate(o => fb.getKeys(o), P)).tk, 'רינה', { time: t0 });
  assert.equal(await t.evaluate(() => new Date().toTimeString().slice(0, 5)), '23:40');
  await fillOut(t, { eta: '23:30' }); await toastIs(t, 'כבר עברה');
  await fillOut(t, { eta: '13:00' }); await toastIs(t, 'כבר עברה');
  await fillOut(t, { dest: 'תצפית כוכבים', kids: 7, eta: '00:30' });
  await sheetOk(t);
  await screenIs(t, 'trip');
  const id = await t.evaluate(() => getTrip().id);
  const out = await until(() => tripDoc(M, P, id), 'trip saved');
  assert.equal(out.month, prev);
  assert.equal(Math.round((out.eta - out.start) / 60000), 50, 'eta is 00:30 of the next day');
  await t.ctx.clock.setSystemTime(t0 + 40 * 60000);
  await t.fill('#kidsBack', '7'); await hideToast(t); await t.tap('#back'); await sheetOk(t);
  const back = await until(async () => { const d = await tripDoc(M, P, id); return d?.status === 'back' && d; }, 'return saved');
  assert.equal(back.month, prev, 'the trip stays in the month it started');
  assert.ok(back.at - back.start >= 39 * 60000 && back.at < back.eta, 'came back on time');
  const inPrev = await M.evaluate(([o, m]) => fb.monthTrips(o, m), [P, prev]), inCur = await M.evaluate(([o, m]) => fb.monthTrips(o, m), [P, cur]);
  assert.equal(inPrev.length, 1); assert.equal(inCur.length, 0);
});

test('an officer with 30 places and 105 classes: numbers, squares, filters, phone and desktop, Excel', { timeout: 240000 }, async () => {
  const K = await phone(BASE, { viewport: { width: 390, height: 844 } });
  await screenIs(K, 'welcome'); await K.tap('#asV'); await screenIs(K, 'login'); await K.tap('#mode');
  await K.fill('#em', `k30-${uniq}@example.com`); await K.fill('#pw', 'secret123'); await K.tap('#go');
  await screenIs(K, 'kabat');
  const seeded = await K.evaluate(async () => {
    const now = Date.now(), ids = [];
    for (let i = 0; i < 30; i++) {
      const groups = ['חצב', 'רקפת', 'כלנית', 'נרקיס'].slice(0, i < 15 ? 4 : 3).map((n, j) => ({ n, a: ['0-1', '1-2', '2-3', '3-4'][j] }));
      ids.push(fb.createOrg({ name: 'מעון ' + (i + 1), phone: '972501112233', ch: '', remind: 120, groups, teachers: ['רינה', 'שירה'] }, true));
    }
    const oids = await Promise.all(ids), uid = fb.user().uid, put = [];
    const trip = (o, p) => { const id = newTripId(), t = { by: 'רינה', grp: 'חצב', age: '0-1', dest: 'הגינה', kids: 10, staff: 2, start: now - 1800000, eta: null, r: now + 7200000, status: 'out', back: null, at: now, month: monthOf(now), uid, ...p }; put.push(fb.putTrip(o, id, t).then(() => [o, id])); };
    oids.forEach((o, i) => {
      if (i < 20) trip(o, { kids: 10 + i, dest: i === 7 ? 'יעדמיוחד' : 'הגינה', ...(i < 5 ? { start: now - 3 * 3600000, r: now - 60000, eta: now - 60000 } : {}) });
      else trip(o, { grp: 'רקפת', age: '1-2', dest: ['=HYPERLINK("http://x")', 'גן, עם פסיק', 'מרכאות "כפולות"', 'הבריכה', 'הבריכה', 'הבריכה', 'הבריכה', 'הבריכה', 'בוטל', 'בוטל'][i - 20], start: now - 3600000 });
    });
    const done = await Promise.all(put);
    await Promise.all(done.slice(20).map(([o, id], j) => fb.patchTrip(o, id, j < 3 ? { status: 'back', back: 9, at: now } : j < 8 ? { status: 'back', back: 10, at: now } : { status: 'cancel', at: now })));
    return oids.length;
  });
  assert.equal(seeded, 30);
  const t0 = Date.now(); await K.reload(); await screenIs(K, 'kabat');
  const kpi = k => K.evaluate(k => document.querySelector(`.kpi[data-kf="${k}"] b`)?.textContent, k);
  await until(async () => await kpi('out') === '20' && await kpi('bad') === '8' && await K.locator('.tile[data-u]').count() === 105, 'board with every place');
  const loadMs = Date.now() - t0;
  console.log(`# board with 30 places ready in ${loadMs} ms`);
  assert.ok(loadMs < 15000);
  assert.deepEqual([await kpi('out'), await kpi('kids'), await kpi('bad')], ['20', String(20 * 10 + 190), '8']);
  assert.equal(await K.locator('.tile.late[data-u]').count(), 5);
  assert.equal(await K.locator('.tile.miss[data-u]').count(), 3);
  assert.ok(await overflow(K) <= 0, 'phone: no sideways scroll');
  const lit = () => K.locator('.tile[data-u]:not(.dim)').count();
  await K.tap('[data-fs="bad"]'); await until(async () => await lit() === 8, 'needs attention: 8 squares lit');
  await K.tap('[data-fs="in"]'); await until(async () => await lit() === 105 - 20 - 3 || await lit() === 105 - 20, 'in the place');
  await K.tap('#fx'); await K.fill('#q', 'יעדמיוחד'); await until(async () => await lit() === 1, 'search by destination finds one class');
  assert.ok((await K.locator('.rr').allTextContents()).join(' ').includes('יעדמיוחד'));
  await K.tap('#fx');
  await K.setViewportSize({ width: 1440, height: 900 }); await sleep(300);
  assert.ok(await overflow(K) <= 0, 'desktop: no sideways scroll');
  await K.tap('[data-ktab="rep"]'); await K.waitForSelector('#csv', { timeout: 20000 });
  const [dl] = await Promise.all([K.waitForEvent('download'), K.tap('#csv')]);
  const csv = fs.readFileSync(await dl.path(), 'utf8'), rows = csv.replace(/^\ufeff/, '').split('\r\n');
  assert.ok(csv.startsWith('\ufeff'), 'Excel sees Hebrew');
  assert.equal(rows.length, 1 + 28, 'header and every trip but the cancelled ones');
  assert.ok(!csv.includes('בוטל'));
  assert.ok(csv.includes(`"'=HYPERLINK(""http://x"")"`), 'a formula is shown as text: ' + rows.find(r => r.includes('HYPERLINK')));
  assert.ok(csv.includes('"גן, עם פסיק"') && csv.includes('"מרכאות ""כפולות"""'));
  assert.ok(await overflow(K) <= 0, 'reports on desktop: no sideways scroll');
});

test('no page errors', () => assert.deepEqual(errors, []));

// the app asks in its own bottom sheet: confirm it (typing first when it asks for text); no sheet, nothing to do
async function sheetOk(p, fill) {
  const ok = await p.waitForSelector('#sheetOk', { timeout: 500 }).catch(() => null);
  if (!ok) return;
  if (fill != null) await p.fill('#sheetIn', fill);
  await ok.tap();
}
