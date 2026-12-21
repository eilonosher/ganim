// Alerts proof-of-enablement end-to-end tests against Firebase Auth+Firestore emulators
// and a real local Cloudflare Worker (wrangler dev):
// - Officer alerts accessible from every tab/state (including 0 places & viewer-only link)
// - Manager & Teacher proof-of-enablement (device status, Worker test alert, "קיבלתי" confirmation)
// - ntfy link click does NOT mark enabled before test + confirmation
// - iPhone Safari (non-standalone) plainly explains Web Push limitation & Add to Home Screen steps
// - Manual officer ping produces 1 notification (skips duplicate local mping-* when Push is active)
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { generateVapidKeys, b64u } from '../worker/webpush.js';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright-core');
const ece = createRequire(import.meta.url)('../worker/node_modules/http_ece');

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const P = 'eilontomerrest';
const FS = 'http://127.0.0.1:8085';
const APP_PORT = 6300 + Math.floor(Math.random() * 150);
const BASE = `http://127.0.0.1:${APP_PORT}/`;
const WORKER_PORT = 8810 + Math.floor(Math.random() * 40);
const WORKER = `http://127.0.0.1:${WORKER_PORT}/`;
const PUSH_PORT = WORKER_PORT + 50;
const CHROME = process.env.CHROME || ['/home/ubuntu/.local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
const uniq = rnd(6);

let appSrv, pushSrv, worker, browser, vapid;
const pushes = [];
const pushDevices = {};
const errors = [];

function makePushDevice(name) {
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.generateKeys();
  const auth = crypto.randomBytes(16);
  pushDevices[name] = { ecdh, auth };
  return { endpoint: `http://127.0.0.1:${PUSH_PORT}/p/${name}`, keys: { p256dh: b64u(ecdh.getPublicKey()), auth: b64u(auth) } };
}

async function openPhone({ device = 'Pixel 5', pushSub = null, iosSafariTab = false, notifPerm = 'default', relay = WORKER, url = BASE } = {}) {
  const ctx = await browser.newContext({ ...devices[device], serviceWorkers: 'block' });
  await ctx.addInitScript(({ pushSub, iosSafariTab, notifPerm, relay }) => {
    window.GANIM_ALERTS_RELAY = relay;
    window.__localNotifs = [];
    if (iosSafariTab) {
      // Simulate real iPhone Safari browser tab: no PushManager, no Notification, not standalone
      try { delete window.PushManager; } catch {}
      try { delete window.Notification; } catch {}
      Object.defineProperty(navigator, 'standalone', { value: false, configurable: true });
      return;
    }
    let perm = notifPerm;
    function FakeNotif(title, opts) { window.__localNotifs.push({ via: 'ctor', title, ...(opts || {}) }); }
    Object.defineProperty(FakeNotif, 'permission', { get: () => perm, configurable: true });
    FakeNotif.requestPermission = async () => { perm = 'granted'; return perm; };
    window.Notification = FakeNotif;
    window.PushManager = window.PushManager || function PushManager() {};
    window.__mockSub = pushSub ? { ...pushSub, active: false } : null;
    const reg = {
      showNotification: async (title, opts) => { window.__localNotifs.push({ via: 'sw', title, ...(opts || {}) }); },
      pushManager: {
        getSubscription: async () => (window.__mockSub && window.__mockSub.active)
          ? { endpoint: window.__mockSub.endpoint, toJSON: () => ({ endpoint: window.__mockSub.endpoint, keys: window.__mockSub.keys }), unsubscribe: async () => { window.__mockSub.active = false; return true; } }
          : null,
        subscribe: async () => {
          if (!window.__mockSub) throw new Error('no mock sub');
          window.__mockSub.active = true;
          return { endpoint: window.__mockSub.endpoint, toJSON: () => ({ endpoint: window.__mockSub.endpoint, keys: window.__mockSub.keys }), unsubscribe: async () => { window.__mockSub.active = false; return true; } };
        },
      },
    };
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        controller: {},
        ready: Promise.resolve(reg),
        getRegistration: async () => reg,
        register: async () => reg,
      },
    });
  }, { pushSub, iosSafariTab, notifPerm, relay });
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(url);
  return Object.assign(p, { ctx });
}

test.before(async () => {
  vapid = await generateVapidKeys();
  appSrv = spawn('python3', ['-m', 'http.server', String(APP_PORT), '--bind', '127.0.0.1', '--directory', ROOT], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch {} await sleep(100); }

  pushSrv = http.createServer((q, s) => {
    const chunks = [];
    q.on('data', c => chunks.push(c));
    q.on('end', () => {
      const to = q.url.split('/').pop(), d = pushDevices[to];
      let body = null;
      try { body = JSON.parse(ece.decrypt(Buffer.concat(chunks), { version: 'aes128gcm', privateKey: d.ecdh, authSecret: d.auth }).toString()); } catch { body = 'undecryptable'; }
      pushes.push({ to, body });
      s.statusCode = 201;
      s.end();
    });
  }).listen(PUSH_PORT);

  const vars = {
    ALLOWED_ORIGINS: `http://127.0.0.1:${APP_PORT}`,
    ALLOWED_PROJECTS: P,
    FIRESTORE_ORIGIN: FS,
    RELAY_EMULATOR: '1',
    NTFY_FORWARD: '0',
    PUSH_TEST_HOSTS: `127.0.0.1:${PUSH_PORT}`,
    VAPID_PUBLIC_KEY: vapid.publicKey,
    VAPID_PRIVATE_KEY: vapid.privateKey,
  };
  const dir = fileURLToPath(new URL('../worker/', import.meta.url));
  worker = spawn(dir + 'node_modules/.bin/wrangler', ['dev', '--port', String(WORKER_PORT), '--ip', '127.0.0.1', '--persist-to', '/tmp/ganim-alerts-e2e-' + rnd(6), ...Object.entries(vars).flatMap(([k, v]) => ['--var', `${k}:${v}`])], {
    cwd: dir,
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' },
    stdio: 'ignore',
  });
  for (let i = 0; i < 300; i++) { try { if ((await fetch(WORKER + 'healthz')).ok) break; } catch {} await sleep(200); }
  assert.ok((await fetch(WORKER + 'healthz')).ok, 'local worker started');

  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
});

test.after(async () => {
  await browser?.close();
  worker?.kill();
  pushSrv?.close();
  appSrv?.kill();
  assert.deepEqual(errors, [], 'no uncaught page errors');
});

test('officer alerts work from every tab/state (incl. 0 places & viewer-only) with real Worker test + confirmation', async () => {
  const K = await openPhone({ pushSub: makePushDevice('kabat1') });
  await K.waitForFunction(() => document.body.dataset.screen === 'welcome');
  await K.tap('#asV');
  await K.waitForFunction(() => document.body.dataset.screen === 'login');
  await K.tap('#mode');
  await K.fill('#em', `kabat-${uniq}@test.local`);
  await K.fill('#pw', 'secret123');
  await K.tap('#go');
  await K.waitForFunction(() => document.body.dataset.screen === 'kabat');

  // Even with 0 places: alerts bar on dash, card on settings, footer button on all tabs
  assert.ok(await K.locator('#kabatDashAlerts').isVisible(), 'officer alerts bar visible on dash with 0 places');
  assert.ok(await K.locator('#alerts').isVisible(), 'officer alerts button visible in footer');
  await K.tap('[data-ktab="settings"]');
  assert.ok(await K.locator('#kabatAlertsCard').isVisible(), 'officer central alerts card visible in settings');
  await K.tap('#kabatAlertsBtn');
  await K.waitForSelector('.sheet');
  assert.match(await K.locator('#alStatus').textContent(), /עוד אין גנים/);
  await K.tap('#subNo');
  await sleep(250);

  // Manager opens a daycare and shares viewer link with this officer
  const M = await openPhone({ pushSub: makePushDevice('mgr1') });
  await M.waitForFunction(() => document.body.dataset.screen === 'welcome');
  await M.tap('#asM');
  await M.waitForFunction(() => document.body.dataset.screen === 'login');
  await M.tap('#mode');
  await M.fill('#em', `mgr-${uniq}@test.local`);
  await M.fill('#pw', 'secret123');
  await M.tap('#go');
  await M.waitForFunction(() => document.body.dataset.screen === 'orgs');
  await M.tap('#new');
  await M.waitForFunction(() => document.body.dataset.screen === 'setup');
  await M.fill('#gan', 'מעון אלון');
  await M.fill('#teachers', 'רינה');
  await M.tap('#tAdd');
  await M.tap('#save');
  await M.waitForSelector('[data-tab="setup"]');

  const viewerLink = await M.evaluate(() => fb.getKeys(oid).then(k => inviteLink(k.vk, 'v')));
  await K.goto('about:blank');
  await K.goto(viewerLink);
  await K.waitForFunction(() => document.body.dataset.screen === 'kabat');
  await K.tap('[data-ktab="dash"]');
  await K.waitForFunction(() => document.querySelector('#kabatDashAlerts')?.textContent.includes('לא מופעלות'));

  // Viewer-only place in places tab MUST also have data-kalert button!
  await K.tap('[data-ktab="places"]');
  await K.waitForSelector('[data-kalert]');
  assert.equal(await K.locator('[data-kalert]').count(), 1, 'viewer-only place has officer alerts button');

  // Open officer alerts sheet from dash bar -> enable Web Push -> send real Worker test -> confirm "קיבלתי"
  await K.tap('[data-ktab="dash"]');
  await K.tap('#kabatDashAlerts');
  await K.waitForSelector('.sheet');
  assert.match(await K.locator('#alExp').textContent(), /מתי הטלפון מצלצל/);
  assert.ok(await K.locator('#testAlert').isDisabled(), 'test button disabled before enablement');

  await K.tap('#push');
  await K.waitForFunction(() => document.querySelector('#alStatus')?.textContent.includes('נותר לשלוח בדיקה'));
  // Must NOT be marked full "מופעלות (אושר)" before test + user confirmation!
  assert.ok(!(await K.locator('#alStatus').textContent()).includes('אושר'), 'not verified before test + confirm');
  assert.ok(await K.locator('#testAlert').isEnabled(), 'test button enabled after push registration');

  const beforePushes = pushes.filter(p => p.to === 'kabat1').length;
  await K.tap('#testAlert');
  await K.waitForSelector('#confirmAlert');
  await sleep(300);
  const afterPushes = pushes.filter(p => p.to === 'kabat1');
  assert.equal(afterPushes.length, beforePushes + 1, 'real encrypted Web Push delivered through Worker');
  assert.match(afterPushes.at(-1).body.title, /בדיקת התראות/);

  await K.tap('#confirmAlert');
  await K.waitForFunction(() => document.querySelector('#alStatus')?.textContent.includes('מופעלות בטלפון הזה (אושר)'));
  await K.tap('#subNo');
  await sleep(250);
  assert.match(await K.locator('#kabatDashAlerts').textContent(), /מופעלות בטלפון הזה \(אושר\)/);

  // If browser push subscription disappears later, status drops back to NOT enabled!
  await K.evaluate(() => { if (window.__mockSub) window.__mockSub.active = false; });
  await K.tap('[data-ktab="settings"]');
  await K.waitForFunction(() => document.querySelector('#kabatAlertsCard [data-al-st]')?.textContent.includes('לא מופעלות'));

  await K.ctx.close();
  await M.ctx.close();
});

test('ntfy link click never marks enabled before test + confirmation; manager & teacher flows work', async () => {
  const M = await openPhone({ pushSub: makePushDevice('mgr2') });
  await M.waitForFunction(() => document.body.dataset.screen === 'welcome');
  await M.tap('#asM');
  await M.waitForFunction(() => document.body.dataset.screen === 'login');
  await M.fill('#em', `mgr-${uniq}@test.local`);
  await M.fill('#pw', 'secret123');
  await M.tap('#go');
  await M.waitForSelector('[data-tab="setup"]');

  // Manager dashboard has alerts bar
  await M.tap('[data-tab="dash"]');
  await M.waitForSelector('#mgrDashAlerts');

  // Manager setup has central alerts card
  await M.tap('[data-tab="setup"]');
  await M.waitForSelector('#mgrAlertsCard');
  await M.locator('#alerts').scrollIntoViewIfNeeded();
  await M.tap('#alerts');
  await M.waitForSelector('.sheet');

  // Expand ntfy details and click #sub (preventing navigation) -> MUST NOT mark "מופעלות"
  await M.tap('.al-det summary');
  await M.evaluate(() => { document.querySelector('#sub')?.addEventListener('click', e => e.preventDefault()); });
  await M.tap('#sub');
  await M.waitForFunction(() => document.querySelector('#alStatus')?.textContent.includes('ממתין לבדיקה'));
  const cardText = await M.locator('#mgrAlertsCard [data-al-st]').textContent();
  assert.ok(!cardText.includes('מופעלות'), 'ntfy click does NOT mark alerts enabled');

  // Only after sending test + tapping "קיבלתי את ההתראה" does it mark confirmed
  await M.tap('#testAlert');
  await M.waitForSelector('#confirmAlert');
  await M.tap('#confirmAlert');
  await M.waitForFunction(() => document.querySelector('#alStatus')?.textContent.includes('מופעלות דרך ntfy (אושר)'));
  await M.tap('#subNo');
  await sleep(250);

  // Teacher homeScreen has proof-of-enablement too
  const tLink = await M.evaluate(() => fb.getKeys(oid).then(k => inviteLink(k.tk, 't')));
  const T = await openPhone({ pushSub: makePushDevice('teacher1'), url: tLink });
  await T.waitForFunction(() => document.body.dataset.screen === 'pick');
  await T.tap('[data-i="0"]');
  await T.waitForFunction(() => document.body.dataset.screen === 'home');
  await T.locator('#alerts').scrollIntoViewIfNeeded();
  await T.tap('#alerts');
  await T.waitForSelector('.sheet');
  await T.tap('#push');
  await T.waitForFunction(() => document.querySelector('#alStatus')?.textContent.includes('נותר לשלוח בדיקה'));
  await T.tap('#testAlert');
  await T.waitForSelector('#confirmAlert');
  await sleep(300);
  assert.equal(pushes.filter(p => p.to === 'teacher1').length, 1, 'teacher test push delivered via Worker');
  await T.tap('#confirmAlert');
  await T.waitForFunction(() => document.querySelector('#alStatus')?.textContent.includes('מופעלות בטלפון הזה (אושר)'));
  await T.tap('#subNo');

  await T.ctx.close();
  await M.ctx.close();
});

test('iPhone Safari (not Home Screen) plainly says Web Push is unsupported with Add to Home Screen steps', async () => {
  const I = await openPhone({ device: 'iPhone 13', iosSafariTab: true });
  await I.waitForFunction(() => document.body.dataset.screen === 'welcome');
  await I.tap('#asM');
  await I.waitForFunction(() => document.body.dataset.screen === 'login');
  await I.fill('#em', `mgr-${uniq}@test.local`);
  await I.fill('#pw', 'secret123');
  await I.tap('#go');
  await I.waitForSelector('[data-tab="setup"]');
  await I.tap('[data-tab="setup"]');
  await I.waitForSelector('#mgrAlertsCard');
  await I.locator('#alerts').scrollIntoViewIfNeeded();
  await I.tap('#alerts');
  await I.waitForSelector('#iosGuide');

  const guide = await I.locator('#iosGuide').textContent();
  assert.match(guide, /Safari באייפון אי אפשר לקבל התראות דחיפה/);
  assert.match(guide, /הוספה למסך הבית/);
  assert.equal(await I.locator('#push').count(), 0, 'no broken Web Push button on iPhone Safari tab');
  await I.ctx.close();
});

test('manual officer ping produces 1 notification on manager board (skips local mping-* when Push is active)', async () => {
  const M = await openPhone({ pushSub: makePushDevice('mgrPing'), notifPerm: 'granted' });
  await M.waitForFunction(() => document.body.dataset.screen === 'welcome');
  await M.tap('#asM');
  await M.waitForFunction(() => document.body.dataset.screen === 'login');
  await M.fill('#em', `mgr-${uniq}@test.local`);
  await M.fill('#pw', 'secret123');
  await M.tap('#go');
  await M.waitForSelector('[data-tab="dash"]');
  await M.tap('[data-tab="dash"]');
  await M.waitForSelector('#mgrDashAlerts');

  // Subscribe manager to Web Push on this device
  await M.tap('#mgrDashAlerts');
  await M.waitForSelector('.sheet');
  await M.tap('#push');
  await M.waitForFunction(() => document.querySelector('#alStatus')?.textContent.includes('נותר לשלוח בדיקה'));
  await M.tap('#subNo');
  await sleep(250);

  // Trigger a Firestore ping doc directly (as an officer manual ping would) while manager board is open
  const targetOid = await M.evaluate(() => oid);
  await M.evaluate(async pid => {
    const now = Date.now(), d = new Date(now), month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    await fb.putTrip(pid, 'tping1234', { status: 'out', by: 'רינה', grp: '', age: '', dest: 'גינה', kids: 10, staff: 2, start: now, eta: null, r: now + 3600000, back: null, at: now, month, uid: fb.user().uid });
    await fb.putPing(pid, 'tping1234_manager', { tripId: 'tping1234', role: 'manager', teacher: 'רינה', at: now, by: 'קב"ט', byUid: fb.user().uid });
  }, targetOid);
  await sleep(600);

  // Because Web Push is active on this device, local showBrowserNotif (mping-*) MUST be skipped!
  const localWhenPushOn = await M.evaluate(() => window.__localNotifs.filter(n => String(n.tag || '').startsWith('mping-')).length);
  assert.equal(localWhenPushOn, 0, 'no duplicate local mping-* notification when Web Push is active');

  // Now drop the PushSubscription (simulate device without Web Push) and send another ping -> local notification DOES fire
  await M.evaluate(() => { if (window.__mockSub) window.__mockSub.active = false; });
  await M.evaluate(async pid => {
    await fb.putPing(pid, 'tping1234_manager', { tripId: 'tping1234', role: 'manager', teacher: 'רינה', at: Date.now() + 5000, by: 'קב"ט', byUid: fb.user().uid });
  }, targetOid);
  await sleep(600);

  const localWhenPushOff = await M.evaluate(() => window.__localNotifs.filter(n => String(n.tag || '').startsWith('mping-')).length);
  assert.equal(localWhenPushOff, 1, 'local mping-* notification fires when Web Push is not active');

  await M.ctx.close();
});

test('escalation policies scope: UI clarifies facility-only and Firestore rules block editing another facility', async () => {
  const M1 = await openPhone();
  await M1.waitForFunction(() => document.body.dataset.screen === 'welcome');
  await M1.tap('#asM');
  await M1.waitForFunction(() => document.body.dataset.screen === 'login');
  await M1.fill('#em', `mgr-${uniq}@test.local`);
  await M1.fill('#pw', 'secret123');
  await M1.tap('#go');
  await M1.waitForSelector('[data-tab="setup"]');
  await M1.tap('[data-tab="setup"]');
  await M1.waitForSelector('#policiesCard');

  const polText = await M1.locator('#policiesCard').textContent();
  assert.match(polText, /מעון אלון בלבד/, 'UI states policies apply only to this facility');
  assert.match(polText, /אינם משפיעים על גנים אחרים במועצה/, 'UI states policies do not affect other council facilities');
  const org1 = await M1.evaluate(() => oid);

  // Second manager of a different facility cannot edit org1's escalation policies
  const M2 = await openPhone();
  await M2.waitForFunction(() => document.body.dataset.screen === 'welcome');
  await M2.tap('#asM');
  await M2.waitForFunction(() => document.body.dataset.screen === 'login');
  await M2.tap('#mode');
  await M2.fill('#em', `mgr2-${uniq}@test.local`);
  await M2.fill('#pw', 'secret123');
  await M2.tap('#go');
  await M2.waitForFunction(() => document.body.dataset.screen === 'orgs');
  const errCode = await M2.evaluate(async pid => {
    try { await fb.saveOrg(pid, { alerts: POL.defaultPolicies() }); return 'allowed'; }
    catch (e) { return e.code || 'err'; }
  }, org1);
  assert.equal(errCode, 'permission-denied', 'Firestore rules block manager from editing another facility policies');

  await M1.ctx.close();
  await M2.ctx.close();
});
