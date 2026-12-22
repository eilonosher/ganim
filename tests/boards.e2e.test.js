// E2E + Firestore rules tests for manager & officer live boards and reports:
// - Emergency actions on every abnormal card + no-GPS rows (>=44px) + manager request-location
// - Honest live indicator with "עודכן ב-HH:MM", offline error banner + retry, auto-reconnect, report offline error
// - "דורש טיפול עכשיו" at top of board above map + single source of truth counts matching across officer & manager
// - Notification click deep-link opens board with red badge & highlights target trip
// - Map pin shows gan name, relative age ("מיקום לפני X דקות"), poor accuracy warning, legend matching threshold
// - Reports filter trips by day (clickable chart bar) and event type (late, fewer kids, more kids)
// - Orphan trip close/cancel with audit + Firestore rules tenant isolation + Worker alert cancel
// - Event acknowledgement with audit + no duplicate fewer-kids text + more-kids event + liveRings accuracy
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium, devices } from 'playwright-core';

const ROOT = path.resolve(import.meta.dirname, '..');
const CHROME = process.env.CHROME || ['/home/ubuntu/.local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, (req.url.split('?')[0] === '/' ? '/index.html' : req.url.split('?')[0]).replace(/^\/+/, ''));
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

const AUTH_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const FS_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const PROJECT = 'eilontomerrest';
const FS_BASE = `http://${FS_HOST}/v1/projects/${PROJECT}/databases/(default)/documents`;

const toFsVal = v => {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsVal) } };
  if (typeof v === 'object') return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, val]) => [k, toFsVal(val)])) } };
  return { stringValue: String(v) };
};
async function fsSet(docPath, obj) {
  const r = await fetch(`${FS_BASE}/${docPath}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', authorization: 'Bearer owner' },
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, toFsVal(v)])) }),
  });
  if (!r.ok) throw new Error(`fsSet ${docPath}: ${r.status} ${await r.text()}`);
}
async function createUser(email, password) {
  const r = await fetch(`http://${AUTH_HOST}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  const d = await r.json();
  if (!d.localId) throw new Error('createUser: ' + JSON.stringify(d));
  return d.localId;
}

const until = async (fn, msg, ms = 15000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) { try { if (await fn()) return true; } catch {} await new Promise(r => setTimeout(r, 100)); }
  assert.fail('timed out: ' + msg);
};

const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
const errors = [];

const uniq = Date.now().toString(36);
const officerEmail = `brd-kabat-${uniq}@test.local`;
const managerEmail = `brd-mgr-${uniq}@test.local`;
const viewerOnlyEmail = `brd-view-${uniq}@test.local`;
const strangerEmail = `brd-str-${uniq}@test.local`;
const officerUid = await createUser(officerEmail, 'TestPass123!');
const managerUid = await createUser(managerEmail, 'TestPass123!');
const viewerOnlyUid = await createUser(viewerOnlyEmail, 'TestPass123!');
const strangerUid = await createUser(strangerEmail, 'TestPass123!');

const now = Date.now();
const dNow = new Date(now);
const month = `${dNow.getFullYear()}-${String(dNow.getMonth() + 1).padStart(2, '0')}`;
const todayNum = dNow.getDate();
const otherDayNum = todayNum > 1 ? todayNum - 1 : 2;
const otherStart = new Date(dNow.getFullYear(), dNow.getMonth(), otherDayNum, 10, 0).getTime();

const oid1 = `org1${uniq}`;
const oid2 = `org2${uniq}`;
const vk1 = `vk${uniq}1234567890123456`;
await fsSet(`orgs/${oid1}`, {
  name: 'מעון השקד', phone: '050-1234567', emergency: '052-7654321', mph: '050-1112233',
  ch: '', remind: 120, owner: officerUid, admins: [officerUid, managerUid], viewers: [officerUid, viewerOnlyUid],
  groups: [{ n: 'חצב', a: '2-3' }, { n: 'רימון', a: '3-4' }, { n: 'זית', a: '1-2' }],
  teachers: ['שירה', 'דנה', 'מיכל'],
  nt: `ganim_t_${oid1}123456`, createdAt: now - 86400000, u: now,
});
await fsSet(`orgs/${oid1}/keys/k`, { tk: `tk${uniq}1234567890123456`, mk: `mk${uniq}123456`, vk: vk1 });
await fsSet(`orgs/${oid1}/members/${viewerOnlyUid}`, { role: 'viewer', key: vk1, at: now });
await fsSet(`orgs/${oid1}/members/${managerUid}`, { role: 'manager', key: `mk${uniq}123456`, at: now });

await fsSet(`orgs/${oid2}`, {
  name: 'גן האלון', phone: '050-9876543', emergency: '052-7654321', mph: '050-9998877',
  ch: '', remind: 120, owner: officerUid, admins: [officerUid], viewers: [officerUid],
  groups: [{ n: 'אורן', a: '4-5' }, { n: 'דקל', a: '3-4' }],
  teachers: ['יעל', 'תמר'],
  nt: `ganim_t_${oid2}123456`, createdAt: now - 86400000, u: now,
});
await fsSet(`orgs/${oid2}/keys/k`, { tk: `tk2${uniq}123456789012345`, mk: `mk2${uniq}12345`, vk: `vk2${uniq}123456789012345` });

// 1) Late trip WITH stale poor-accuracy GPS (47 min ago, acc 3500m) in oid1
await fsSet(`orgs/${oid1}/trips/tlate00001`, {
  status: 'out', grp: 'חצב', age: '2-3', by: 'שירה', dest: 'פארק הירקון',
  kids: 16, staff: 2, start: now - 110 * 60000, eta: now - 45 * 60000, r: now - 45 * 60000, back: null, at: now - 110 * 60000, month, uid: managerUid,
});
await fsSet(`orgs/${oid1}/locs/tlate00001`, {
  lat: 32.099, lng: 34.805, acc: 3500, at: now - 47 * 60000, uid: managerUid,
});
// 2) Active on-time trip WITHOUT GPS (never sent location) in oid1
await fsSet(`orgs/${oid1}/trips/tnoloc0001`, {
  status: 'out', grp: 'רימון', age: '3-4', by: 'דנה', dest: 'הספרייה העירונית',
  kids: 14, staff: 2, start: now - 20 * 60000, eta: now + 40 * 60000, r: now + 40 * 60000, back: null, at: now - 20 * 60000, month, uid: managerUid,
});
// 3) Return with MORE children (16 instead of 14) today in oid1
await fsSet(`orgs/${oid1}/trips/tmore00001`, {
  status: 'back', grp: 'זית', age: '1-2', by: 'מיכל', dest: 'גן הוורדים',
  kids: 14, back: 16, staff: 2, start: now - 80 * 60000, eta: now - 10 * 60000, r: now - 10 * 60000, at: now - 15 * 60000, month, uid: managerUid,
});
// 4) Return with FEWER children (12 instead of 14) today in oid2
await fsSet(`orgs/${oid2}/trips/tmiss00001`, {
  status: 'back', grp: 'אורן', age: '4-5', by: 'יעל', dest: 'גינת המשחקים',
  kids: 14, back: 12, staff: 2, start: now - 90 * 60000, eta: now - 10 * 60000, r: now - 10 * 60000, at: now - 20 * 60000, month, uid: officerUid,
});
// 5) Normal trip on another day of the same month in oid1
await fsSet(`orgs/${oid1}/trips/tother0001`, {
  status: 'back', grp: 'חצב', age: '2-3', by: 'שירה', dest: 'חצר הטבע',
  kids: 15, back: 15, staff: 2, start: otherStart, eta: otherStart + 120 * 60000, r: otherStart + 120 * 60000, back: 15, at: otherStart + 90 * 60000, month, uid: managerUid,
});

async function openAs(email, roleSeed, oidSeed = '') {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', reducedMotion: 'reduce' });
  await ctx.route(/tile\.openstreetmap\.org|ntfy\.sh/, r => r.fulfill({ status: 200, body: '' }));
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE);
  await page.waitForFunction(() => typeof fb !== 'undefined' && fb && fb.signIn, { timeout: 15000 });
  if (roleSeed) await page.evaluate(([r, o]) => { store.set('role', r); if (o) store.set('oid', o); }, [roleSeed, oidSeed]);
  await page.evaluate(async ([em]) => { await fb.signIn(em, 'TestPass123!'); }, [email]);
  await page.reload();
  await page.waitForFunction(() => typeof fb !== 'undefined' && fb && fb.user(), { timeout: 15000 });
  return { ctx, page };
}

test('Officer & Manager boards: single source of truth counts match, no duplicate fewer-kids text, more-kids event, urgent above map, >=44px emergency actions, map pin gan/age/accuracy/legend, liveRings', async () => {
  const { ctx: kCtx, page: K } = await openAs(officerEmail, 'viewer');
  const { ctx: mCtx, page: M } = await openAs(managerEmail, 'manager', oid1);
  await until(() => K.locator('#urgentSec .uc').count().then(c => c === 3), 'officer urgent section rendered');
  await until(() => K.locator('.lmk').count(), 'officer map marker mounted');
  await until(() => M.locator('#urgentSec .uc').count().then(c => c === 2), 'manager urgent section rendered');

  // 1) Officer urgent section sits ABOVE the map
  assert.equal(await K.evaluate(() => document.querySelector('#urgentSec').getBoundingClientRect().top < document.querySelector('#mapSlot').getBoundingClientRect().top), true, 'urgent section is above the map');

  // 2) Single source of truth: Officer (oid1 + oid2) has 3 urgent events: tmiss, tmore, tlate
  assert.equal(await K.locator('.kpi[data-kf="bad"] b').innerText(), '3', 'officer KPI bad === 3');
  assert.equal(await K.locator('#urgentSec .uc').count(), 3, 'officer urgent card rows === 3');
  assert.equal(await K.locator('[data-ktab="dash"] .tbadge').innerText(), '3', 'officer tab badge === 3');

  // 3) Single source of truth: Manager (oid1) has 2 urgent events: tmore, tlate — same as officer filtered to oid1!
  assert.equal(await M.locator('.kpi[data-kf="bad"] b').innerText(), '2', 'manager KPI bad === 2');
  assert.equal(await M.locator('#urgentSec .uc').count(), 2, 'manager urgent card rows === 2');
  assert.equal(await M.locator('[data-tab="dash"] .tbadge').innerText(), '2', 'manager tab badge === 2');
  assert.equal(await M.locator('.uc[data-utid="tmore00001"]').count(), 1, 'more-kids return appears in manager urgent section');
  assert.equal(await K.locator('.uc[data-utid="tmore00001"]').count(), 1, 'more-kids return appears in officer urgent section');

  // 4) No duplicate "חזרו 12 מתוך 14 ילדים" text in the place card below (unitRow says "חזרו עם פחות ילדים", backRow says "חזרו 12 מתוך 14 ילדים")
  const placeText = await K.locator('.pl', { hasText: 'גן האלון' }).innerText();
  assert.equal((placeText.match(/חזרו 12 מתוך 14 ילדים/g) || []).length, 1, 'fewer-kids count text appears once, not duplicated');

  // 5) No-GPS row in .mapno has >=44px emergency actions (alert teacher, alert manager, call, WhatsApp, close) and works without a map pin
  const noLocRow = K.locator('.mapno-row[data-noloc="tnoloc0001"]');
  assert.equal(await noLocRow.count(), 1, 'no-location trip rendered in mapno');
  // read the heights in one pass: the board re-renders on every live update, so a held button handle can go stale
  let heights = [];
  await until(async () => { heights = await noLocRow.locator('.u-btn').evaluateAll(bs => bs.map(b => b.getBoundingClientRect().height)); return heights.length > 0; }, 'no-loc buttons rendered');
  for (const h of heights) assert.ok(h >= 44, `no-loc button >=44px (got ${h})`);
  await noLocRow.locator('[data-ping="teacher"]').click();
  await until(() => K.locator('#toast').innerText().then(t => t.includes('התראה נשלחה לגננת')).catch(() => false), 'no-GPS alert sent by officer');

  // Manager can request location update on urgent card too (different trip so independent cooldown)
  const mLateCard = M.locator('.uc[data-utid="tlate00001"]');
  await mLateCard.locator('[data-ping="teacher"]').click();
  await until(() => M.locator('#toast').innerText().then(t => t.includes('בקשת עדכון מיקום נשלחה')).catch(() => false), 'manager location request sent');

  // 6) Map pin shows gan name, relative age ("מיקום לפני 47 דקות"), poor accuracy (>3km not hidden), and matching legend
  const pinText = await K.locator('.lmk').first().innerText();
  assert.match(pinText, /מעון השקד/, 'map pin shows gan name');
  assert.match(pinText, /מיקום לפני 4\d דקות/, 'map pin shows relative age');
  await K.evaluate(() => { [...MAP.mk.values()][0].m.openPopup(); });
  const popText = await K.locator('.lpop').innerText();
  assert.match(popText, /מעון השקד/, 'popup shows gan name');
  assert.match(popText, /דיוק מיקום נמוך מאוד \(±3\.5 ק"מ\)/, 'poor accuracy (>3km) is shown, not hidden');
  assert.match(await K.locator('.mlgd').innerText(), /לא התעדכן מעל 10 דקות/, 'legend matches actual stale threshold');

  // 7) liveRings math: classes sum === 5 (3 in oid1 + 2 in oid2), daycares sum === 2
  const rings = await K.locator('.ring').evaluateAll(fs => fs.map(f => f.getAttribute('aria-label')));
  const clsRing = rings.find(r => r.startsWith('הכיתות עכשיו:')) || '';
  const plcRing = rings.find(r => r.startsWith('הגנים והמעונות:')) || '';
  assert.match(clsRing, /במעון 1, בטיול 1, דורש טיפול 3/, 'class ring accurately counts 1 in, 1 out, 3 bad: ' + clsRing);
  assert.match(plcRing, /כולם בפנים 0, יש קבוצה בטיול 0, דורש טיפול 2/, 'daycares ring accurately sums to 2: ' + plcRing);

  await kCtx.close();
  await mCtx.close();
});

test('Honest live status, offline banner + auto-reconnect, offline report error (not zeros), and notification click deep-link', async () => {
  const { ctx, page: K } = await openAs(officerEmail, 'viewer');
  await until(() => K.locator('.live').innerText().then(t => /עודכן ב-\d\d:\d\d/.test(t)).catch(() => false), 'officer live badge shows HH:MM');

  // Disconnect network -> banner appears immediately
  await ctx.setOffline(true);
  await K.evaluate(() => window.dispatchEvent(new Event('offline')));
  await until(() => K.locator('.conn-err').count(), 'connection error banner shown offline');
  assert.match(await K.locator('.live').innerText(), /אין חיבור/);
  assert.equal(await K.locator('#connRetry').innerText(), 'לנסות שוב');

  // Switch to reports while offline -> must show error box, NOT fake zeros
  await K.locator('[data-ktab="rep"]').click();
  await until(() => K.locator('.rep-err').count(), 'offline report shows error box');
  assert.equal(await K.locator('.sum4').count(), 0, 'no fake zero summary cards when offline');

  // Reconnect -> retry loads all 5 trips, and board clears banner automatically
  await ctx.setOffline(false);
  await K.evaluate(() => window.dispatchEvent(new Event('online')));
  await K.locator('#repRetry').click();
  await until(() => K.locator('#krows .rr').count().then(c => c === 5), 'report loads after retry');

  // Reports: filter by specific day bar + by event type (fewer kids / more kids / late)
  await K.locator(`.ccb-d[data-rday="${otherDayNum}"]`).click();
  await until(() => K.locator('#krows .rr').count().then(c => c === 1), 'filtered to 1 trip for clicked day');
  assert.match(await K.locator('#krows').innerText(), /חצר הטבע/);
  await K.locator('#kdayClear').click();
  await until(() => K.locator('#krows .rr').count().then(c => c === 5), 'day filter cleared');

  await K.locator('[data-rissue="miss"]').click();
  await until(() => K.locator('#krows .rr').count().then(c => c === 1), 'filtered to fewer-children trip');
  await K.locator('[data-rissue="more"]').click();
  await until(() => K.locator('#krows .rr').count().then(c => c === 1), 'filtered to more-children trip');
  assert.match(await K.locator('#krows').innerText(), /גן הוורדים/);

  // Notification click deep-link from settings tab -> lands on board with red badge + highlighted card
  await K.locator('[data-ktab="settings"]').click();
  await until(() => K.locator('[data-ktab="settings"].on').count(), 'on settings tab');
  await K.goto(`${BASE}#open=board&oid=${oid1}&tid=tlate00001`);
  await until(() => K.locator('[data-ktab="dash"].on').count(), 'landed on board tab');
  await until(() => K.locator('#notifBadge').count(), 'red notification badge shown');
  await until(() => K.locator('.uc[data-utid="tlate00001"].flash').count().then(c => c === 1), 'target urgent card highlighted');

  await ctx.close();
});

test('Event acknowledgement + Orphan trip close/cancel with audit + Firestore rules tenant isolation', async () => {
  // 1) Stranger CANNOT close or ack another org's trip
  const { ctx: sCtx, page: S } = await openAs(strangerEmail, 'viewer');
  const strRes = await S.evaluate(async ([o, id]) => {
    try { await fb.patchTrip(o, id, { status: 'cancel', at: Date.now(), closedBy: 'stranger', closedAt: Date.now(), closedRole: 'officer' }); return 'ok'; }
    catch (e) { return e.code; }
  }, [oid1, 'tnoloc0001']);
  assert.equal(strRes, 'permission-denied', 'stranger cannot close/cancel another org trip');
  await sCtx.close();

  // 2) Viewer-only officer (NOT owner/admin) CAN acknowledge an event and close an orphan trip WITH audit (and liveRings + counts update!)
  const { ctx: vCtx, page: V } = await openAs(viewerOnlyEmail, 'viewer');
  await until(() => V.locator('#urgentSec .uc').count().then(c => c === 2), 'viewer-only officer sees 2 urgent events in oid1');

  // Acknowledge the more-kids event -> disappears from urgent, appears in "טופל היום" with audit!
  await V.locator('.uc[data-utid="tmore00001"] [data-uack]').click();
  await until(() => V.locator('.kpi[data-kf="bad"] b').innerText().then(t => t === '1'), 'KPI drops to 1 after ack');
  assert.equal(await V.locator('#urgentSec .uc').count(), 1, 'urgent rows drop to 1 after ack');
  assert.match(await V.locator('.handled-box summary').innerText(), /טופל היום \(1\)/);

  // Close orphan active trip tlate00001 via UI confirm sheet -> removes from active trips, deletes locs, decrements KPI to 0!
  await V.locator('.uc[data-utid="tlate00001"] [data-uclose="back"]').click();
  await V.waitForSelector('#sheetOk', { timeout: 5000 });
  await V.locator('#sheetOk').click();
  await until(() => V.locator('.kpi[data-kf="bad"] b').innerText().then(t => t === '0'), 'KPI drops to 0 after closing orphan late trip');
  assert.match(await V.locator('.handled-box summary').innerText(), /טופל היום \(2\)/);
  await vCtx.close();

  // 3) Manager cancels remaining active trip tnoloc0001 with audit
  const { ctx: mCtx, page: M } = await openAs(managerEmail, 'manager', oid1);
  const cancelNoLoc = M.locator('.gc [data-uclose="cancel"][data-tid="tnoloc0001"]');
  await until(() => cancelNoLoc.count(), 'manager sees cancel button on active trip');
  await cancelNoLoc.first().click();
  await M.waitForSelector('#sheetOk', { timeout: 5000 });
  await M.locator('#sheetOk').click();
  await until(() => M.locator('.kpi[data-kf="out"] b').innerText().then(t => t === '0'), 'active trips drop to 0 after manager cancels orphan trip');
  await mCtx.close();
});

test('no page errors', () => {
  assert.deepEqual(errors, []);
});

test.after(async () => {
  await browser.close();
  server.close();
});
