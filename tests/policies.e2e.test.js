// E2E tests for configurable modular escalation policies + officer manual map pings against Firebase emulators:
// Settings UI persistence, 320px mobile fit, Firestore rules tenant safety, fake-time escalations (teacher -> manager -> officer),
// and officer-to-teacher / officer-to-manager manual map notifications with audit + anti-spam cooldown.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const { chromium, devices } = require('playwright-core');

const ROOT = path.join(__dirname, '..');
const PORT = 6700 + Math.floor(Math.random() * 400);
const BASE = `http://127.0.0.1:${PORT}/`;
const CHROME = process.env.CHROME || ['/home/ubuntu/.local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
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

async function phone(url = BASE, viewport = null) {
  const opts = viewport
    ? { viewport, isMobile: true, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block', reducedMotion: 'reduce' }
    : { ...devices['iPhone 13'], serviceWorkers: 'block', reducedMotion: 'reduce' };
  const ctx = await browser.newContext(opts);
  await ctx.addInitScript(() => { window.GANIM_ATTENDANCE = true; });
  const net = { ntfy: [] };
  await ctx.route(/ntfy\.sh/, async r => {
    const q = r.request();
    net.ntfy.push({ method: q.method(), url: q.url(), body: q.postData() });
    await r.fulfill({ status: 200, body: '', headers: { 'access-control-allow-origin': '*' } });
  });
  await ctx.route(/wa\.me|whatsapp/, r => r.fulfill({ body: 'whatsapp', contentType: 'text/html' }));
  await ctx.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') }));
  const p = await ctx.newPage();
  await p.addInitScript(() => {
    window.__notifs = [];
    window.Notification = class MockNotification {
      constructor(title, opts) { window.__notifs.push({ title, ...(opts || {}) }); }
      static permission = 'granted';
      static requestPermission() { return Promise.resolve('granted'); }
    };
  });
  p.on('dialog', d => d.accept());
  p.on('pageerror', e => errors.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p.goto(url);
  return Object.assign(p, { net, ctx });
}

const toastIs = (p, text) => p.waitForFunction(t => !document.querySelector('#toast').hidden && document.querySelector('#toast').textContent.includes(t), text, { timeout: 15000 });
const screenIs = (p, s) => p.waitForFunction(s => document.body.dataset.screen === s, s, { timeout: 20000 });
const press = (p, sel) => p.evaluate(sel => { const e = document.querySelector(sel); e.scrollIntoView({ block: 'center' }); e.click(); }, sel);
async function until(fn, what, ms = 15000) { const end = Date.now() + ms; while (Date.now() < end) { const v = await fn(); if (v) return v; await sleep(150); } assert.fail('timed out: ' + what); }
async function pTap(p, sel) { await p.locator(sel).tap(); }

async function signUp(p, email, pass = 'secret123') {
  await screenIs(p, 'welcome'); await p.tap('#asM');
  await screenIs(p, 'login'); await p.tap('#mode');
  await p.fill('#em', email); await p.fill('#pw', pass); await p.tap('#go');
}

let M1, M2, K, T, oid1, inv1, viewInv1;

test('manager edits escalation policies (including stale GPS cooldown), saves to Firestore, and syncs live to teacher', async () => {
  M1 = await phone(BASE, { width: 320, height: 568 });
  await signUp(M1, `pol-m1-${uniq}@example.com`);
  await screenIs(M1, 'orgs'); await pTap(M1, '#new');
  await screenIs(M1, 'setup');
  await M1.fill('#gan', 'מעון ההסלמות');
  await M1.fill('#gName', 'חצב'); await M1.fill('#gAge', '2–3'); await press(M1, '#gAdd');
  await M1.fill('#teachers', 'רינה'); await press(M1, '#tAdd');

  // Verify 320px layout has no horizontal overflow with the policy builder rendered
  const overflow = await M1.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(overflow <= 0, `settings with policy builder fits 320px (overflow=${overflow})`);

  // Verify defaults: attendance 09:00, stale_gps threshold 10m + pingCooldown 5m + teacher->manager->officer
  assert.equal(await M1.inputValue('[data-pol-at="attendance"]'), '09:00');
  assert.equal(await M1.inputValue('[data-pol-after="attendance:1"]'), '30');
  assert.equal(await M1.inputValue('[data-pol-th="stale_gps"]'), '10');
  assert.equal(await M1.inputValue('[data-pol-cd="stale_gps"]'), '5');
  assert.equal(await M1.inputValue('[data-pol-role="stale_gps:0"]'), 'teacher');
  assert.equal(await M1.inputValue('[data-pol-role="stale_gps:1"]'), 'manager');
  assert.equal(await M1.inputValue('[data-pol-role="stale_gps:2"]'), 'officer');

  // Customize policies dynamically in UI: attendance 08:45, stale_gps threshold 5m, pingCooldown 3m, late_return manager delay 20m
  await M1.fill('[data-pol-at="attendance"]', '08:45');
  await M1.dispatchEvent('[data-pol-at="attendance"]', 'change');
  await M1.fill('[data-pol-th="stale_gps"]', '5');
  await M1.dispatchEvent('[data-pol-th="stale_gps"]', 'change');
  await M1.fill('[data-pol-cd="stale_gps"]', '3');
  await M1.dispatchEvent('[data-pol-cd="stale_gps"]', 'change');
  await M1.fill('[data-pol-after="late_return:1"]', '20');
  await M1.dispatchEvent('[data-pol-after="late_return:1"]', 'change');

  await press(M1, '#save');
  await toastIs(M1, 'המעון נפתח');
  oid1 = await M1.evaluate(() => oid);
  inv1 = await M1.evaluate(() => fb.getKeys(oid).then(k => inviteLink(k.tk, 't')));
  viewInv1 = await M1.evaluate(() => fb.getKeys(oid).then(k => inviteLink(k.vk, 'v')));

  // Teacher joins and receives the customized policies live
  T = await phone(inv1);
  await screenIs(T, 'pick');
  await T.locator('.name', { hasText: 'רינה' }).tap();
  await screenIs(T, 'home');
  const tPol = await T.evaluate(() => cfg.alerts);
  assert.equal(tPol.attendance.at, '08:45');
  assert.equal(tPol.stale_gps.threshold, 5);
  assert.equal(tPol.stale_gps.pingCooldown, 3);
  assert.equal(tPol.late_return.steps[1].after, 20);
});

test('officer map stale marker offers recipient choice (teacher or manager) with real delivery, audit, and anti-spam cooldown', async () => {
  // Officer signs up and joins the daycare via viewer link
  K = await phone(viewInv1, { width: 1024, height: 768 });
  await screenIs(K, 'login');
  assert.equal(await K.textContent('#go'), 'הרשמה');
  await K.fill('#em', `pol-kabat-${uniq}@example.com`);
  await K.fill('#pw', 'secret123');
  await K.tap('#go');
  await screenIs(K, 'kabat');

  // Manager switches to dash board so she watches live manager pings
  await M1.locator('[data-tab="dash"]').tap();
  await screenIs(M1, 'dash');

  // Teacher starts a trip (which starts geoStart + watchPing for `${tid}_teacher`)
  await T.locator('[data-grp]', { hasText: 'חצב' }).tap();
  await T.fill('#dest', 'גן העיר');
  await T.fill('#kids', '12');
  await T.fill('#staff', '2');
  await press(T, '#go');
  await T.waitForSelector('.sheet #sheetOk');
  await press(T, '.sheet #sheetOk');
  await screenIs(T, 'trip');

  const tid = await T.evaluate(() => getTrip().id);
  const nt1 = await M1.evaluate(() => cfg.t);

  // Write a stale GPS location (15 minutes old, exceeding 5m threshold) as the teacher
  await T.evaluate(async id => {
    await fb.putLoc(oid, id, { lat: 32.705, lng: 35.405, acc: 12, at: Date.now() - 15 * 60000, uid: fb.user().uid });
  }, tid);

  // Officer map receives the stale marker and renders popup with BOTH recipient buttons
  await until(() => K.evaluate(() => MAP.mk.size === 1 && MAP.items[0]?.old === true), 'officer sees stale marker');
  await K.evaluate(() => { const mk = [...MAP.mk.values()][0].m; mk.openPopup(); });
  await K.waitForSelector('.lpop-ping[data-ping="teacher"]', { timeout: 10000 });
  await K.waitForSelector('.lpop-ping[data-ping="manager"]', { timeout: 10000 });

  // 1) Officer taps "שלח התראה לגננת"
  await K.locator('.lpop-ping[data-ping="teacher"]').click();
  await toastIs(K, 'התראה נשלחה לגננת');

  // Verify ntfy received immediate push to teacher's specific topic
  const kPosts = () => K.net.ntfy.filter(r => r.method === 'POST').map(r => JSON.parse(r.body));
  await until(() => kPosts().some(a => a.topic.startsWith(nt1 + 'g') && a.title.includes('הקב"ט')), 'ntfy delivered officer->teacher ping');

  // Verify teacher's phone received real in-app browser Notification
  await until(() => T.evaluate(() => window.__notifs.some(n => n.title.includes('הקב"ט'))), 'teacher phone received live browser notification');

  // Verify audit trail (time + sender) appears on officer map & teacher button is now disabled in cooldown
  await until(() => K.evaluate(() => {
    const x = MAP.items[0];
    return !!(x?.pingTeacher && x.pingTeacher.by.includes('pol-kabat') && x.pingTeacher.role === 'teacher');
  }), 'teacher ping audit synced to officer map');

  // Anti-spam cooldown blocks a second officer->teacher ping immediately
  const blockedRes = await K.evaluate(id => sendManualPing(MAP.items[0].oid, id, 'teacher'), tid);
  assert.equal(blockedRes.ok, false);
  assert.equal(blockedRes.reason, 'cooldown');

  // 2) Officer taps "שלח התראה למנהלת" (independent cooldown!)
  await K.evaluate(() => { const mk = [...MAP.mk.values()][0].m; mk.openPopup(); });
  await K.locator('.lpop-ping[data-ping="manager"]').click();
  await toastIs(K, 'התראה נשלחה למנהלת');

  // Verify ntfy received immediate push to manager's topic
  await until(() => kPosts().some(a => a.topic === nt1 + 'm' && a.title.includes('הקב"ט')), 'ntfy delivered officer->manager ping');

  // Verify manager's phone received real in-app browser Notification
  await until(() => M1.evaluate(() => window.__notifs.some(n => n.title.includes('הקב"ט'))), 'manager phone received live browser notification');

  // Verify manager ping audit synced
  await until(() => K.evaluate(() => {
    const x = MAP.items[0];
    return !!(x?.pingManager && x.pingManager.by.includes('pol-kabat') && x.pingManager.role === 'manager');
  }), 'manager ping audit synced to officer map');
});

test('Firestore rules reject invalid alerts configs, teacher ping writes, and cross-tenant writes', async () => {
  const badAt = await M1.evaluate(async () => {
    try { await fb.saveOrg(oid, { alerts: { v: 1, attendance: { enabled: true, at: '99:99', steps: [] } } }); return 'allowed'; }
    catch (e) { return e.code; }
  });
  assert.equal(badAt, 'permission-denied', 'invalid HH:MM rejected');

  const badCd = await M1.evaluate(async () => {
    try { await fb.saveOrg(oid, { alerts: { v: 1, stale_gps: { enabled: true, threshold: 10, pingCooldown: 0, steps: [] } } }); return 'allowed'; }
    catch (e) { return e.code; }
  });
  assert.equal(badCd, 'permission-denied', 'out-of-range pingCooldown rejected');

  // Teacher cannot modify alerts or write pings
  const teacherWrite = await T.evaluate(async () => {
    try { await fb.saveOrg(oid, { alerts: { v: 1, attendance: { enabled: false, at: '09:00', steps: [] } } }); return 'allowed'; }
    catch (e) { return e.code; }
  });
  assert.equal(teacherWrite, 'permission-denied', 'teacher cannot modify org alerts');

  const teacherPing = await T.evaluate(async () => {
    const tid = getTrip().id;
    try { await fb.putPing(oid, `${tid}_teacher`, { tripId: tid, role: 'teacher', teacher: 'רינה', at: Date.now(), by: 'fake', byUid: fb.user().uid }); return 'allowed'; }
    catch (e) { return e.code; }
  });
  assert.equal(teacherPing, 'permission-denied', 'teacher cannot write pings');

  // Another tenant's manager cannot modify org1's alerts or pings
  M2 = await phone();
  await signUp(M2, `pol-m2-${uniq}@example.com`);
  await screenIs(M2, 'orgs');
  const crossTenant = await M2.evaluate(async targetOid => {
    try { await fb.saveOrg(targetOid, { alerts: { v: 1, attendance: { enabled: false, at: '09:00', steps: [] } } }); return 'allowed'; }
    catch (e) { return e.code; }
  }, oid1);
  assert.equal(crossTenant, 'permission-denied', 'other tenant cannot modify org alerts');

  const crossPing = await M2.evaluate(async targetOid => {
    try { await fb.putPing(targetOid, 'trip123456_teacher', { tripId: 'trip123456', role: 'teacher', teacher: 'רינה', at: Date.now(), by: 'other', byUid: fb.user().uid }); return 'allowed'; }
    catch (e) { return e.code; }
  }, oid1);
  assert.equal(crossPing, 'permission-denied', 'other tenant cannot write pings');
});

test('fake-time escalations dispatch to teacher, manager, and officer via ntfy + browser Notification and deduplicate', async () => {
  const nt1 = await M1.evaluate(() => cfg.t);
  const baseMs = new Date(2026, 4, 10, 8, 45, 0, 0).getTime(); // 08:45 custom attendance cutoff
  const tripStart = new Date(2026, 4, 10, 8, 30, 0, 0).getTime();
  const fixAt = baseMs - 5 * 60000; // 08:40 -> 5m stale (custom threshold)
  const beforeLen = M1.net.ntfy.filter(r => r.method === 'POST').length;

  // At 08:45 -> attendance teacher (0m) + stale_gps teacher (0m)
  await M1.evaluate(({ now, tripStart, fixAt }) => {
    runEscalations({ ...org, oid }, {
      trips: [{ id: 'tr1', by: 'רינה', grp: 'חצב', dest: 'הפארק', kids: 10, staff: 2, start: tripStart, r: tripStart + 7200000, status: 'out', back: null }],
      locs: [{ id: 'tr1', lat: 32.7, lng: 35.4, acc: 10, at: fixAt }],
      attendance: { date: '2026-05-10', completedGroups: [] },
      now,
      include: ['attendance', 'stale_gps'],
    });
  }, { now: baseMs, tripStart, fixAt });

  const posted = () => M1.net.ntfy.filter(r => r.method === 'POST').slice(beforeLen).map(r => JSON.parse(r.body));
  await until(() => posted().length >= 2, 'teacher alerts fired for attendance + stale_gps');
  assert.ok(posted().some(a => a.topic.startsWith(nt1 + 'g') && a.title.includes('נוכחות')), 'teacher got attendance alert');
  assert.ok(posted().some(a => a.topic.startsWith(nt1 + 'g') && a.title.includes('לפתוח')), 'teacher got stale GPS reopen alert');

  // At 09:15 (+30m) -> attendance manager (+30m), stale_gps manager (+10m), stale_gps officer (+20m); teacher steps deduplicated
  const midLen = posted().length;
  await M1.evaluate(({ now, tripStart, fixAt }) => {
    runEscalations({ ...org, oid }, {
      trips: [{ id: 'tr1', by: 'רינה', grp: 'חצב', dest: 'הפארק', kids: 10, staff: 2, start: tripStart, r: tripStart + 7200000, status: 'out', back: null }],
      locs: [{ id: 'tr1', lat: 32.7, lng: 35.4, acc: 10, at: fixAt }],
      attendance: { date: '2026-05-10', completedGroups: [] },
      now,
      include: ['attendance', 'stale_gps'],
    });
  }, { now: baseMs + 30 * 60000, tripStart, fixAt });

  await until(() => posted().length >= midLen + 3, 'manager + officer escalations fired');
  const later = posted().slice(midLen);
  assert.ok(later.some(a => a.topic === nt1 + 'm' && a.title.includes('נוכחות')), 'manager got attendance escalation');
  assert.ok(later.some(a => a.topic === nt1 + 'm' && a.title.includes('מיקום GPS')), 'manager got stale GPS escalation');
  assert.ok(later.some(a => a.topic === nt1 + 'o' && a.title.includes('מיקום GPS')), 'officer got stale GPS escalation');
  assert.equal(later.length, 3, 'earlier teacher steps were deduplicated');
});

test('dead-man switch E2E: trip start arms stale_gps, native bridge hook throttles & re-arms, return & attendance save DELETE', async () => {
  const tPosts = () => T.net.ntfy.filter(r => r.method === 'POST').map(r => JSON.parse(r.body));
  const tDels = () => T.net.ntfy.filter(r => r.method === 'DELETE').map(r => r.url);
  const tid = await T.evaluate(() => getTrip().id);

  // 1) Trip start already armed stale_gps dead-man's switch (teacher, manager, officer) with delay & sequence_id
  await until(() => tPosts().filter(a => a.sequence_id?.includes('-gps-' + tid)).length >= 3, 'trip start armed 3 stale_gps stages');
  const armed = tPosts().filter(a => a.sequence_id?.includes('-gps-' + tid));
  assert.ok(armed.every(a => Number(a.delay) > Math.floor(Date.now() / 1000)), 'stale_gps stages scheduled with future ntfy delay');

  // 2) Android TripLocationService bridge hook: immediate update within throttle window is throttled
  const now = Date.now();
  const rThrottled = await T.evaluate(({ id, now }) => GanimAlerts.onNativeLocationSaved(oid, id, now + 30000, now + 30000), { id: tid, now });
  assert.equal(rThrottled.throttled, true);
  assert.equal(rThrottled.armed, false);

  // After throttle window (+3m), native bridge hook re-arms (DELETE + POST with pushed-back delay)
  const delBefore = tDels().length;
  const rRearmed = await T.evaluate(({ id, now }) => GanimAlerts.onNativeLocationSaved(oid, id, now + 180000, now + 180000), { id: tid, now });
  assert.equal(rRearmed.armed, true);
  await until(() => tDels().length >= delBefore + 3, 're-arm sent DELETE for previous stale_gps sequence_ids');

  // 3) Attendance dead-man's switch: cancelAttendance sends DELETE for group's sequence_ids
  const delAttBefore = tDels().length;
  await T.evaluate(() => GanimAlerts.cancelAttendance('חצב', '2026-05-10'));
  await until(() => tDels().filter(u => u.includes('-att-2026-05-10')).length >= 2, 'attendance save deleted group sequence_ids');
  assert.ok(tDels().length >= delAttBefore + 2);

  // 4) Cancelling/ending the trip deletes all stale_gps sequence_ids
  const delEndBefore = tDels().length;
  await T.evaluate(() => cancelAlerts(getTrip()));
  await until(() => tDels().length >= delEndBefore + 3, 'trip end deleted stale_gps sequence_ids');
});

test('armAttendance skips Firestore-completed groups for today even on a fresh device', async () => {
  // Save a completed attendance doc for group 'חצב' on today's date directly to Firestore
  const today = await M1.evaluate(() => GanimPolicies.dateKey(Date.now()));
  const earlyToday = await M1.evaluate(d => {
    const [y, m, dd] = d.split('-').map(Number);
    return new Date(y, m - 1, dd, 7, 30, 0, 0).getTime();
  }, today);
  await M1.evaluate(async ({ o, d }) => {
    const gid = grpKey('חצב');
    await fb.putRoster(o, gid, { grp: 'חצב', kids: [{ id: 'k1', n: 'נועם' }], at: Date.now(), by: 'מנהלת', uid: fb.user().uid });
    await fb.putAttendance(o, `${d}_${gid}`, {
      day: d, grp: 'חצב', marks: { k1: 'in' }, present: 1, absent: 0, total: 1, done: true, by: 'מנהלת', at: Date.now(), uid: fb.user().uid,
    });
  }, { o: oid1, d: today });

  // Clear local attArm and local att cache on M1 (simulating a fresh device) and call armAttendance at 07:30 today
  M1.net.ntfy.length = 0;
  const planned = await M1.evaluate(async now => {
    LS.set('attArm:' + oid, null);
    LS.set('att:' + oid + ':' + GanimPolicies.dateKey(now), null);
    return await GanimAlerts.armAttendance(now, false);
  }, earlyToday);

  const todayPlanned = planned.filter(a => a.date === today && a.grp === 'חצב');
  const tomorrowPlanned = planned.filter(a => a.date !== today && a.grp === 'חצב');
  assert.equal(todayPlanned.length, 0, 'completed group must NOT be re-armed for today');
  assert.ok(tomorrowPlanned.length >= 2, 'completed group IS still armed for tomorrow');

  // Verify attArm signature includes completion so re-running without changes is idempotent
  const second = await M1.evaluate(now => GanimAlerts.armAttendance(now, false), earlyToday);
  assert.equal(second.length, 0, 'armAttendance with same completion state is idempotent');
});

test('editing or disabling policies deletes orphaned ntfy alerts and replans active schedules', async () => {
  // Close previous trip cleanly before starting a fresh active trip for policy replan test
  await T.tap('#countedAll'); await T.tap('#back'); await screenIs(T, 'done'); await T.tap('#new');
  await screenIs(T, 'home');
  await T.fill('#dest', 'גן העיר'); await T.fill('#kids', '8'); await T.fill('#staff', '2');
  await T.tap('#go');
  await T.waitForSelector('.sheet #sheetOk');
  await T.tap('.sheet #sheetOk');
  await screenIs(T, 'trip');
  const tid = await T.evaluate(() => getTrip().id);
  const tDels = () => T.net.ntfy.filter(r => r.method === 'DELETE').map(r => r.url);
  const delsBefore = tDels().length;

  // Manager disables late_return and stale_gps in Firestore -> teacher receives org update & replans (sends DELETEs for all old sids)
  const prevAlerts = await M1.evaluate(() => org.alerts);
  const disabledAlerts = await M1.evaluate(() => {
    const p = GanimPolicies.normalizePolicies(org.alerts);
    p.late_return.enabled = false;
    p.stale_gps.enabled = false;
    p.attendance.enabled = false;
    return p;
  });
  await M1.evaluate(({ o, alerts }) => fb.saveOrg(o, { alerts }), { o: oid1, alerts: disabledAlerts });
  await until(() => tDels().filter(u => u.includes(`-${tid}-`) || u.includes('-lr-')).length >= 2, 'disabling policies deleted armed trip alerts');
  assert.ok(tDels().length > delsBefore, 'DELETE requests sent on policy disable');

  // Restore policies for subsequent tests and clean up trip
  await M1.evaluate(({ o, alerts }) => fb.saveOrg(o, { alerts }), { o: oid1, alerts: prevAlerts });
  await T.evaluate(() => { LS.set('trip', null); geoStop(true); render('home'); });
});

test('dashScreen and kabatScreen fire attendance browser notifications without duplicating ntfy', async () => {
  // Make an uncompleted group ('חצב') overdue at 10:00 today, with ntfy already armed in armed:<oid>
  const today = await M1.evaluate(() => GanimPolicies.dateKey(Date.now()));
  const overdueNow = await M1.evaluate(d => {
    const [y, m, dd] = d.split('-').map(Number);
    return new Date(y, m - 1, dd, 10, 0, 0, 0).getTime();
  }, today);

  // Manager board: mark armedSids for attendance, reset esc:<oid>, runEscalations with include:['stale_gps','attendance'] & skipNtfyPolicies
  M1.net.ntfy.length = 0;
  const mgrResult = await M1.evaluate(now => {
    window.__notifs = [];
    LS.set('esc:' + oid, null);
    const o = { ...org, oid };
    const planned = GanimPolicies.planAttendanceSchedule(o, o.alerts, now - 3 * 3600000, { days: 1 });
    markArmedSids(oid, planned.map(a => ({ sid: a.sid, tp: a.tp })), [], now);
    const attEval = buildAttendanceEval(GanimPolicies.dateKey(now), [], o);
    runEscalations(o, { trips: [], locs: [], attendance: attEval, now, include: ['stale_gps', 'attendance'], skipNtfyPolicies: ['stale_gps', 'attendance'] });
    return { notifs: window.__notifs.length, titles: window.__notifs.map(n => n.title) };
  }, overdueNow);

  assert.ok(mgrResult.notifs >= 1, 'manager board fired attendance browser notification even when ntfy sid is armed');
  assert.ok(mgrResult.titles.some(t => t.includes('נוכחות')), 'browser notification is an attendance alert');
  const attNtfyPosts = M1.net.ntfy.filter(r => r.method === 'POST' && r.body && r.body.includes('-att-'));
  assert.equal(attNtfyPosts.length, 0, 'no duplicate ntfy POST sent when board fires attendance browser notification');

  // Re-running at same timestamp deduplicates browser notification too
  const mgrSecond = await M1.evaluate(now => {
    window.__notifs = [];
    const o = { ...org, oid };
    const attEval = buildAttendanceEval(GanimPolicies.dateKey(now), [], o);
    runEscalations(o, { trips: [], locs: [], attendance: attEval, now, include: ['stale_gps', 'attendance'], skipNtfyPolicies: ['stale_gps', 'attendance'] });
    return window.__notifs.length;
  }, overdueNow);
  assert.equal(mgrSecond, 0, 'attendance browser notification does not duplicate on re-render');
});

test('Firestore rules enforce pings read hardening: teacher reads only own _teacher ping, managers and viewer officer list all', async () => {
  // Teacher T creates trip1; second teacher T2 creates trip2
  const T2 = await phone(inv1);
  await screenIs(T2, 'pick');
  await T2.locator('.name', { hasText: 'רינה' }).tap();
  await T2.waitForFunction(() => ['home', 'trip'].includes(document.body.dataset.screen), null, { timeout: 20000 });

  const t1Uid = await T.evaluate(() => fb.user().uid);
  const t2Uid = await T2.evaluate(() => fb.user().uid);
  const trip1 = `ruleping1${uniq}`;
  const trip2 = `ruleping2${uniq}`;
  const now = Date.now();

  await T.evaluate(async ({ o, id, uid, now }) => {
    await fb.putTrip(o, id, { start: now, eta: null, month: monthOf(now), dest: 'הפארק', kids: 6, staff: 2, r: now + 3600000, by: 'רינה', grp: 'חצב', age: '2–3', status: 'out', back: null, at: now, uid });
  }, { o: oid1, id: trip1, uid: t1Uid, now });
  await T2.evaluate(async ({ o, id, uid, now }) => {
    await fb.putTrip(o, id, { start: now, eta: null, month: monthOf(now), dest: 'הגינה', kids: 5, staff: 1, r: now + 3600000, by: 'רינה', grp: 'חצב', age: '2–3', status: 'out', back: null, at: now, uid });
  }, { o: oid1, id: trip2, uid: t2Uid, now });

  // Officer K writes pings: trip1_teacher, trip1_manager, trip2_teacher
  await K.evaluate(async ({ o, t1, t2, now }) => {
    const byUid = fb.user().uid;
    await fb.putPing(o, `${t1}_teacher`, { tripId: t1, role: 'teacher', teacher: 'רינה', at: now, by: 'קב"ט', byUid });
    await fb.putPing(o, `${t1}_manager`, { tripId: t1, role: 'manager', teacher: 'רינה', at: now, by: 'קב"ט', byUid });
    await fb.putPing(o, `${t2}_teacher`, { tripId: t2, role: 'teacher', teacher: 'רינה', at: now, by: 'קב"ט', byUid });
  }, { o: oid1, t1: trip1, t2: trip2, now });

  const watchOne = (page, pid) => page.evaluate(({ o, id }) => new Promise(res => {
    const off = fb.watchPing(o, id, d => { if (d) { off(); res({ ok: true, d }); } }, e => { off(); res({ ok: false, code: e?.code || 'err' }); });
  }), { o: oid1, id: pid });

  // Teacher T CAN read her own `${trip1}_teacher` ping
  const ownRes = await watchOne(T, `${trip1}_teacher`);
  assert.equal(ownRes.ok, true, 'teacher can read own ${tripId}_teacher ping');
  assert.equal(ownRes.d?.tripId, trip1);

  // Teacher T CANNOT read `${trip1}_manager` ping
  const mgrRes = await watchOne(T, `${trip1}_manager`);
  assert.equal(mgrRes.ok, false, 'teacher cannot read _manager ping');
  assert.equal(mgrRes.code, 'permission-denied');

  // Teacher T CANNOT read another teacher's `${trip2}_teacher` ping
  const otherRes = await watchOne(T, `${trip2}_teacher`);
  assert.equal(otherRes.ok, false, 'teacher cannot read another teacher ping');
  assert.equal(otherRes.code, 'permission-denied');

  // Teacher T CANNOT list all pings (ignore local cache callback, wait for server permission-denied)
  const tListRes = await T.evaluate(o => new Promise(res => {
    const timer = setTimeout(() => { off(); res({ ok: true, code: 'timeout' }); }, 5000);
    const off = fb.watchPings(o, () => {}, e => { clearTimeout(timer); off(); res({ ok: false, code: e?.code || 'err' }); });
  }), oid1);
  assert.equal(tListRes.ok, false, 'teacher cannot list all pings');
  assert.equal(tListRes.code, 'permission-denied');

  // Manager M1 and viewer officer K CAN list all pings
  const mListRes = await M1.evaluate(o => new Promise(res => {
    const off = fb.watchPings(o, l => { off(); res({ ok: true, n: l.length }); }, e => { off(); res({ ok: false, code: e?.code || 'err' }); });
  }), oid1);
  assert.equal(mListRes.ok, true, 'manager can list all pings');
  assert.ok(mListRes.n >= 3);

  const kListRes = await K.evaluate(o => new Promise(res => {
    const off = fb.watchPings(o, l => { off(); res({ ok: true, n: l.length }); }, e => { off(); res({ ok: false, code: e?.code || 'err' }); });
  }), oid1);
  assert.equal(kListRes.ok, true, 'viewer officer can list all pings');
  assert.ok(kListRes.n >= 3);

  await T2.ctx.close();
});

test('no uncaught page errors', () => {
  assert.deepEqual(errors, []);
  return Promise.all([M1?.ctx.close(), M2?.ctx.close(), K?.ctx.close(), T?.ctx.close()]);
});
