// Live check of the deployed alerts worker against DEV with a real browser push service: a Chrome tab on the DEV site
// subscribes as the DEV manager, the DEV officer alerts her, and the notification is shown by the service worker.
// Strangers, unsigned and foreign-origin requests are refused. Run: node scripts/worker-live-dev.mjs <workerUrl> [cdpUrl]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright-core';
const W = process.argv[2], CDP = process.argv[3] || 'http://localhost:29229', APP = 'https://ganim-app-dev.web.app', KEY = process.env.DEV_FIREBASE_API_KEY;
if (!KEY) { console.error('DEV_FIREBASE_API_KEY is not set. Run: export DEV_FIREBASE_API_KEY=<DEV web API key from the Firebase console, project eilontomerrest>'); process.exit(1); }
assert.ok(W && W.endsWith('/'), 'worker url ending with /');
const seed = JSON.parse(fs.readFileSync(new URL('../.dev-seed-output.json', import.meta.url)));
const idt = 'https://identitytoolkit.googleapis.com/v1/accounts:';
const signIn = async a => (await (await fetch(idt + 'signInWithPassword?key=' + KEY, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: a.email, password: a.password, returnSecureToken: true }) })).json()).idToken;
const anon = async () => (await (await fetch(idt + 'signUp?key=' + KEY, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true }) })).json()).idToken;
const T = Object.fromEntries(Object.entries(seed.daycares[0].notificationTopics).map(([k, v]) => [k, String(v).replace(/^https?:\/\/[^/]+\//, '')]));
const H = (tok, origin = APP) => ({ 'Content-Type': 'application/json', ...(origin ? { Origin: origin } : {}), ...(tok ? { Authorization: 'Bearer ' + tok } : {}) });
const send = (tok, topic, sid, title, { origin, delay } = {}) => fetch(W, { method: 'POST', headers: H(tok, origin), body: JSON.stringify({ topic, sequence_id: sid, title, message: 'בדיקת שירות ההתראות', click: APP + '/', ...(delay ? { delay: String(delay) } : {}) }) });
const sleep = ms => new Promise(r => setTimeout(r, ms));

assert.equal((await fetch(W + 'healthz')).status, 200);
const { publicKey } = await (await fetch(W + 'key')).json();
const [off, mgr, stranger] = [await signIn(seed.accounts.officer), await signIn(seed.accounts.manager), await anon()];

const browser = await chromium.connectOverCDP(CDP);
const ctx = browser.contexts()[0];
await ctx.grantPermissions(['notifications'], { origin: APP });
const page = await ctx.newPage();
await page.goto(APP + '/install.html');
const sub = await page.evaluate(async k => {
  const reg = await navigator.serviceWorker.register('sw.js');
  await navigator.serviceWorker.ready;
  const b = Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(k.length / 4) * 4, '=')), c => c.charCodeAt(0));
  const old = await reg.pushManager.getSubscription(); if (old) await old.unsubscribe();
  return (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b })).toJSON();
}, publicKey);
const shown = async tag => { for (let i = 0; i < 60; i++) { const n = await page.evaluate(async t => (await (await navigator.serviceWorker.ready).getNotifications()).filter(x => x.tag === t).map(x => ({ title: x.title, body: x.body })), tag); if (n.length) return n[0]; await sleep(500); } return null; };
const r = Math.random().toString(36).slice(2, 7), out = {};
try {
  assert.equal((await fetch(W + 'sub', { method: 'POST', headers: H(stranger), body: JSON.stringify({ topics: [T.manager], sub }) })).status, 403, 'stranger cannot follow');
  const f = await fetch(W + 'sub', { method: 'POST', headers: H(mgr), body: JSON.stringify({ topics: [T.manager], sub }) });
  assert.equal(f.status, 200, 'manager follows: ' + await f.text() + ' ' + new URL(sub.endpoint).host + ' ' + Object.keys(sub.keys || {}));
  let t0 = Date.now();
  assert.equal((await send(off, T.manager, 'now' + r, 'מהקב"ט ' + r)).status, 200);
  out.now = { shown: await shown('now' + r), ms: Date.now() - t0 };
  assert.ok(out.now.shown, 'officer alert shown in the browser');
  const at = Math.round(Date.now() / 1000) + 20;
  assert.equal((await send(mgr, T.manager, 'due' + r, 'מתוזמנת ' + r, { delay: at })).status, 200);
  assert.equal((await send(mgr, T.manager, 'cxl' + r, 'מבוטלת ' + r, { delay: at })).status, 200);
  assert.equal((await fetch(W + T.manager + '/cxl' + r, { method: 'DELETE', headers: H(mgr) })).status, 200);
  assert.equal(await shown('due' + r).then(n => n && Date.now() / 1000 < at - 2), false, 'not before its time');
  out.due = { shown: await shown('due' + r), lateS: Math.round(Date.now() / 1000 - at) };
  assert.ok(out.due.shown, 'timed alert shown');
  out.cancelled = await shown('cxl' + r).catch(() => null);
  assert.equal(out.cancelled, null, 'cancelled alert never shown');
  assert.equal((await send(stranger, T.manager, 'x' + r, 'זר')).status, 403);
  assert.equal((await send('', T.manager, 'y' + r, 'בלי חתימה')).status, 401);
  assert.equal((await send(mgr, T.manager, 'z' + r, 'אתר זר', { origin: 'https://evil.example' })).status, 403);
} finally {
  await fetch(W + 'sub', { method: 'DELETE', headers: H(mgr), body: JSON.stringify({ topics: [], sub }) });
  await page.close();
}
console.log(JSON.stringify(out, null, 1));
console.log('LIVE WORKER OK');
process.exit(0);
