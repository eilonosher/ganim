// End-to-end checks for the Android APK WebView bridge + Firestore REST location lifecycle against the Firebase emulators.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const { chromium, devices } = require('playwright-core');

const ROOT = path.join(__dirname, '..');
const PORT = 7700 + Math.floor(Math.random() * 600);
const BASE = `http://127.0.0.1:${PORT}/`;
const CHROME = process.env.CHROME || ['/home/ubuntu/.local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const uniq = Math.random().toString(36).slice(2, 8);
const TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64');

let server, browser;
const errors = [];

before(async () => {
  server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '--directory', ROOT], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch {} await sleep(100); }
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
});
after(async () => { await browser?.close(); server?.kill(); });

const screenIs = (p, s) => p.waitForFunction(s => document.body.dataset.screen === s, s, { timeout: 20000 });
async function until(fn, what, ms = 20000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { const v = await fn(); if (v) return v; await sleep(200); }
  assert.fail('timed out: ' + what);
}

async function openPhone(url = BASE, { androidBridge = false, ntfyLog = null } = {}) {
  const ctx = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', reducedMotion: 'reduce' });
  await ctx.route(/ntfy\.sh/, r => {
    if (ntfyLog) {
      let body = null;
      try { body = r.postDataJSON(); } catch {}
      ntfyLog.push({ method: r.request().method(), url: r.request().url(), body });
    }
    return r.fulfill({ status: 200, body: '', headers: { 'access-control-allow-origin': '*' } });
  });
  await ctx.route(/wa\.me|whatsapp/, r => r.fulfill({ body: 'whatsapp', contentType: 'text/html' }));
  await ctx.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 200, contentType: 'image/png', body: TILE }));
  if (androidBridge) {
    await ctx.addInitScript(() => {
      window.__androidCalls = [];
      window.__androidAlerts = [];
      window.__androidStatus = '';
      window.__androidTracking = false;
      window.GanimAndroid = {
        startTrip(json) {
          window.__androidTracking = true;
          window.__androidStatus = 'wait';
          window.__androidCalls.push({ fn: 'startTrip', data: JSON.parse(json) });
        },
        stopTrip(json) {
          window.__androidTracking = false;
          window.__androidStatus = '';
          window.__androidCalls.push({ fn: 'stopTrip', data: JSON.parse(json) });
        },
        updateAuth(json) {
          window.__androidCalls.push({ fn: 'updateAuth', data: JSON.parse(json) });
        },
        requestPermissions() {
          window.__androidCalls.push({ fn: 'requestPermissions' });
        },
        saveFile(name, mime, content) {
          window.__androidCalls.push({ fn: 'saveFile', data: { name, mime, content } });
        },
        sendAlert(id, json) {
          window.__androidAlerts.push(JSON.parse(json));
          setTimeout(() => window.__ganimAlertDone(id, 200), 5);
        },
        getStatus() { return window.__androidStatus; },
        isTracking() { return window.__androidTracking; },
      };
    });
  }
  const p = await ctx.newPage();
  p.on('dialog', d => d.accept());
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(url);
  return Object.assign(p, { ctx });
}

function restLocUrl(s, oid = s.oid, tripId = s.tripId) {
  return `${s.firestoreOrigin}/v1/projects/${s.projectId}/databases/(default)/documents/orgs/${oid}/locs/${tripId}`;
}

async function restPatchLoc(s, { lat, lng, acc = 12, at = Date.now(), extra = null, oid = s.oid, tripId = s.tripId }) {
  const fields = {
    lat: { doubleValue: Math.round(lat * 1e5) / 1e5 },
    lng: { doubleValue: Math.round(lng * 1e5) / 1e5 },
    acc: { integerValue: String(acc) },
    at: { integerValue: String(at) },
    uid: { stringValue: s.uid },
    ...(extra || {}),
  };
  return fetch(restLocUrl(s, oid, tripId), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${s.idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields }),
  });
}

test('Android APK bridge: starts only on trip, writes orgs/{oid}/locs/{tripId} via Firestore REST while locked, enforces rules, stops & deletes on return and cancel', async () => {
  // 1. Manager creates a daycare
  const M = await openPhone();
  await screenIs(M, 'welcome');
  await M.tap('#asM');
  await screenIs(M, 'login');
  await M.tap('#mode');
  await M.fill('#em', `mgr-and-${uniq}@example.com`);
  await M.fill('#pw', 'secret123');
  await M.tap('#go');
  await screenIs(M, 'orgs');
  await M.tap('#new');
  await screenIs(M, 'setup');
  await M.fill('#gan', 'מעון אנדרואיד');
  await M.fill('#gName', 'חצב');
  await M.tap('#gAdd');
  await M.fill('#teachers', 'שירה');
  await M.tap('#tAdd');
  await M.fill('#phone', '050-1234567');
  await M.tap('#save');
  await M.waitForSelector('[data-tab="dash"]');
  const inv = await M.evaluate(() => fb.getKeys(oid).then(k => inviteLink(k.tk, 't')));
  await M.tap('[data-tab="dash"]');
  await screenIs(M, 'dash');

  // 2. Teacher opens invite inside the Android APK WebView
  const tNtfy = [];
  const T = await openPhone(inv, { androidBridge: true, ntfyLog: tNtfy });
  await screenIs(T, 'pick');
  await T.locator('.name', { hasText: 'שירה' }).first().tap();
  await screenIs(T, 'home');

  // Before starting a trip: service has NOT been started, and PWA install button is hidden
  assert.equal((await T.evaluate(() => window.__androidCalls)).length, 0, 'foreground service must not start before a trip');
  assert.equal(await T.locator('#inst').count(), 0, 'PWA install prompt hidden inside Android APK');

  // 3. Teacher starts a trip -> bridge startTrip called with valid Firebase Auth session
  await T.locator('[data-grp]', { hasText: 'חצב' }).first().tap();
  await T.fill('#dest', 'גן השעשועים');
  await T.fill('#kids', '14');
  await T.fill('#staff', '2');
  await T.tap('#go');
  await T.waitForSelector('.sheet #sheetOk');
  await T.tap('.sheet #sheetOk');
  await screenIs(T, 'trip');

  const startCall = await until(async () => {
    const calls = await T.evaluate(() => window.__androidCalls);
    return calls.find(c => c.fn === 'startTrip') || null;
  }, 'GanimAndroid.startTrip called');

  const s = startCall.data;
  assert.match(s.oid, /^[a-z0-9]{8,40}$/);
  assert.match(s.tripId, /^[a-z0-9]{8,40}$/);
  assert.ok(s.uid && s.idToken && s.projectId === 'eilontomerrest');
  assert.equal(s.firestoreOrigin, 'http://127.0.0.1:8085');

  // Stale-GPS dead-man's switch arm spec passed from GanimAlerts.getStaleGpsArmSpec to native service
  assert.ok(s.staleGpsArm, 'startTrip must include staleGpsArm spec');
  assert.equal(s.staleGpsArm.ntfyBase, 'https://ntfy.sh/');
  assert.ok(s.staleGpsArm.throttleMs >= 30000, 'throttleMs passed to native');
  assert.ok(Array.isArray(s.staleGpsArm.dels) && s.staleGpsArm.dels.length >= 2, 'dels passed to native');
  assert.ok(Array.isArray(s.staleGpsArm.posts) && s.staleGpsArm.posts.length >= 2, 'posts passed to native');
  assert.ok(s.staleGpsArm.posts.every(p => p.sid.includes('-gps-' + s.tripId) && p.at > s.staleGpsArm.refAt), 'posts have trip stale_gps sids and future timestamps');

  // Single owner (native): WebView must NOT double-arm stale_gps alerts to ntfy
  await sleep(400);
  const webviewStalePosts = [...tNtfy.map(r => r.body), ...await T.evaluate(() => window.__androidAlerts)].filter(b => !b?.del && b?.sequence_id?.includes('-gps-' + s.tripId) || b?.sid?.includes('-gps-' + s.tripId) && !b.del);
  assert.equal(webviewStalePosts.length, 0, 'WebView must not double-arm stale_gps when Android bridge is active');

  // Wait until the trip document is written to Firestore before native REST PATCH
  await until(async () => (await M.locator('.gc').count()) >= 1, 'trip visible on manager board');

  // 4. Simulate native TripLocationService sending GPS via Firestore REST while screen is locked
  const patchRes = await restPatchLoc(s, { lat: 32.70123, lng: 35.44123, acc: 15 });
  assert.equal(patchRes.status, 200, 'Firestore REST PATCH accepted under firestore.rules');

  // Native service notifies WebView status -> explicit Hebrew locked-screen privacy text shown
  await T.evaluate(() => { window.__androidStatus = 'on'; window.__ganimAndroidGeo('on'); });
  const geoTxt = await T.locator('#geo').textContent();
  assert.match(geoTxt, /גם כשהמסך נעול/);
  assert.match(geoTxt, /נמחק מיד בחזרה/);
  assert.match(geoTxt, /לא נשמר מסלול/);

  // Manager's live map displays the pin from the native REST write
  await until(() => M.locator('.lmk', { hasText: 'חצב' }).count(), 'pin on manager map from native REST write');

  // Manual GPS ping from officer/manager reaches the teacher in-app even in native Android mode
  await M.evaluate(({ tid }) => fb.putPing(oid, `${tid}_teacher`, {
    tripId: tid,
    role: 'teacher',
    teacher: 'שירה',
    at: Date.now(),
    by: 'קב"ט',
    byUid: fb.user().uid,
  }), { tid: s.tripId });
  await until(async () => {
    const txt = await T.locator('#toast').textContent().catch(() => '');
    return /נא לחדש עדכון GPS/.test(txt || '');
  }, 'teacher in Android WebView receives in-app manual GPS ping toast');

  // 5. Security & privacy invariants enforced by firestore.rules over REST:
  // (a) No route history / extra fields allowed
  const badFieldRes = await restPatchLoc(s, { lat: 32.7, lng: 35.44, extra: { route: { stringValue: 'history' } } });
  assert.equal(badFieldRes.status, 403, 'extra route field rejected by firestore.rules');

  // (b) Tenant isolation: teacher cannot write to another org
  const otherOrgRes = await restPatchLoc(s, { lat: 32.7, lng: 35.44, oid: 'otherorg123456' });
  assert.equal(otherOrgRes.status, 403, 'cross-tenant write rejected by firestore.rules');

  // (c) Teacher cannot read locs
  const readRes = await fetch(restLocUrl(s), { headers: { Authorization: `Bearer ${s.idToken}` } });
  assert.equal(readRes.status, 403, 'teacher cannot read locs');

  // Calendar reminder (.ics) delegates to native saveFile inside the Android WebView
  await T.tap('#cal');
  const calCall = await until(async () => {
    const calls = await T.evaluate(() => window.__androidCalls);
    return calls.find(c => c.fn === 'saveFile') || null;
  }, 'GanimAndroid.saveFile called for calendar reminder');
  assert.equal(calCall.data.name, 'tizkoret-tiyul.ics');
  assert.match(calCall.data.content, /BEGIN:VCALENDAR/);

  // 6. Teacher marks return -> stopTrip({ drop: true }) called immediately, loc deleted, post-return writes blocked
  await T.tap('#countedAll');
  await T.tap('#back');
  await screenIs(T, 'done');

  const stopCall = await until(async () => {
    const calls = await T.evaluate(() => window.__androidCalls);
    return calls.find(c => c.fn === 'stopTrip') || null;
  }, 'GanimAndroid.stopTrip called on return');
  assert.equal(stopCall.data.drop, true);
  assert.equal(stopCall.data.tripId, s.tripId);

  // Single owner (native): WebView must NOT send duplicate stale_gps DELETEs on return
  await sleep(300);
  const webviewStaleDels = [...tNtfy.filter(r => r.method === 'DELETE' && r.url.includes('-gps-' + s.tripId)), ...(await T.evaluate(() => window.__androidAlerts)).filter(b => b.del && b.sid.includes('-gps-' + s.tripId))];
  assert.equal(webviewStaleDels.length, 0, 'WebView must not duplicate stale_gps DELETEs on return when native owns tracking');

  // Pin disappears from manager's map
  await until(async () => (await M.locator('.lmk').count()) === 0, 'pin removed after return');

  // Post-return REST PATCH rejected by firestore.rules
  const afterReturnRes = await restPatchLoc(s, { lat: 32.705, lng: 35.445 });
  assert.equal(afterReturnRes.status, 403, 'cannot write location after trip returns');

  // 7. Cancel trip flow: starts service, cancels -> stopTrip({ drop: true }), loc deleted, post-cancel writes blocked
  await T.tap('#new');
  await screenIs(T, 'home');
  await T.evaluate(() => { window.__androidCalls = []; });
  await T.locator('[data-grp]', { hasText: 'חצב' }).first().tap();
  await T.fill('#dest', 'הפארק');
  await T.fill('#kids', '10');
  await T.fill('#staff', '2');
  await T.tap('#go');
  await T.waitForSelector('.sheet #sheetOk');
  await T.tap('.sheet #sheetOk');
  await screenIs(T, 'trip');

  const startCall2 = await until(async () => {
    const calls = await T.evaluate(() => window.__androidCalls);
    return calls.find(c => c.fn === 'startTrip') || null;
  }, 'second startTrip called');
  const s2 = startCall2.data;
  await until(async () => (await M.locator('.gc').count()) >= 1, 'second trip visible');
  assert.equal((await restPatchLoc(s2, { lat: 32.71, lng: 35.45 })).status, 200);
  await until(() => M.locator('.lmk', { hasText: 'חצב' }).count(), 'second pin on map');

  await T.tap('#cancel');
  await T.waitForSelector('.sheet #sheetOk');
  await T.tap('.sheet #sheetOk');
  await screenIs(T, 'home');

  const stopCall2 = await until(async () => {
    const calls = await T.evaluate(() => window.__androidCalls);
    return calls.find(c => c.fn === 'stopTrip') || null;
  }, 'stopTrip called on cancel');
  assert.equal(stopCall2.data.drop, true);
  assert.ok(s2.staleGpsArm && s2.staleGpsArm.dels.length >= 2, 'second trip also passes staleGpsArm');
  await sleep(300);
  const webviewStaleDels2 = [...tNtfy.filter(r => r.method === 'DELETE' && r.url.includes('-gps-' + s2.tripId)), ...(await T.evaluate(() => window.__androidAlerts)).filter(b => b.del && b.sid.includes('-gps-' + s2.tripId))];
  assert.equal(webviewStaleDels2.length, 0, 'WebView must not duplicate stale_gps DELETEs on cancel when native owns tracking');

  await until(async () => (await M.locator('.lmk').count()) === 0, 'pin removed after cancel');
  assert.equal((await restPatchLoc(s2, { lat: 32.72, lng: 35.46 })).status, 403, 'cannot write location after cancel');

  // Inside the app every alert leaves through the app (ntfy.sh refuses browser publishes), never by the page's own fetch
  const sentByApp = await T.evaluate(async () => {
    queueAlerts([{ tp: 'gandevtestm', sid: 'appsend1', title: 'בדיקה', message: 'נשלח דרך האפליקציה', click: appLink(), at: Date.now() + 600000 }], true);
    queueAlerts([{ tp: 'gandevtestm', sid: 'appsend1', del: true }], true);
    await flushAlerts();
    for (let i = 0; i < 50 && (LS.get('alerts') || []).length; i++) await new Promise(r => setTimeout(r, 100));
    return { left: (LS.get('alerts') || []).length, sent: window.__androidAlerts.filter(a => a.sid === 'appsend1') };
  });
  assert.equal(sentByApp.left, 0, 'queue drained through the app');
  const post = sentByApp.sent.find(a => !a.del);
  assert.ok(post && post.tp === 'gandevtestm' && post.message && post.click.startsWith('http') && post.delay > Date.now() / 1000, 'scheduled alert handed to the app');
  assert.ok(sentByApp.sent.some(a => a.del), 'cancel handed to the app');
  assert.equal(tNtfy.length, 0, 'the page never calls ntfy.sh itself inside the app');

  await T.ctx.close();
  await M.ctx.close();
});

test('no page errors', () => {
  assert.deepEqual(errors, []);
});
