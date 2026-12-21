// The Cloudflare alerts worker (wrangler dev) against the Auth/Firestore emulators: the Firestore rules decide who may
// publish or follow a topic; followers get an encrypted Web Push, timed alerts wait for their time and can be cancelled.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { generateVapidKeys, b64u } from '../worker/webpush.js';

const ece = createRequire(import.meta.url)('../worker/node_modules/http_ece');
const P = 'eilontomerrest', AUTH = 'http://127.0.0.1:9099', FS = 'http://127.0.0.1:8085', PORT = 8797, PUSH = 8796, NTFY = 8795;
const R = `http://127.0.0.1:${PORT}/`, APP = 'https://ganim-app-dev.web.app';
const rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const pushes = [], ntfy = [], devices = {};
let pushSrv, ntfySrv, worker, vapid, gone = new Set();

async function user(anon) {
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(anon ? { returnSecureToken: true } : { email: rnd(8) + '@t.dev', password: 'pw123456', returnSecureToken: true }) });
  const j = await r.json();
  return { uid: j.localId, tok: j.idToken };
}
const S = v => ({ stringValue: v }), A = l => ({ arrayValue: { values: l.map(S) } });
const put = (path, fields) => fetch(`${FS}/v1/projects/${P}/databases/(default)/documents/${path}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }) });
const H = (tok, { oid = '', origin = APP } = {}) => ({ 'Content-Type': 'application/json', ...(origin ? { Origin: origin } : {}), ...(tok ? { Authorization: 'Bearer ' + tok } : {}), ...(oid ? { 'X-Ganim-Org': oid } : {}) });
const send = (tok, topic, { sid = 's' + rnd(6), del = false, delay, ...o } = {}) => fetch(del ? R + topic + '/' + sid : R, {
  method: del ? 'DELETE' : 'POST', headers: H(tok, o),
  body: del ? undefined : JSON.stringify({ topic, sequence_id: sid, title: 'כותרת', message: 'הודעה ' + sid, click: APP + '/', ...(delay ? { delay: String(delay) } : {}) }),
});
function device(name) {
  const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
  const auth = crypto.randomBytes(16);
  devices[name] = { ecdh, auth };
  return { endpoint: `http://127.0.0.1:${PUSH}/p/${name}`, keys: { p256dh: b64u(ecdh.getPublicKey()), auth: b64u(auth) } };
}
const follow = (tok, topics, sub, o = {}) => fetch(R + 'sub', { method: 'POST', headers: H(tok, o), body: JSON.stringify({ topics, sub }) });
const got = name => pushes.filter(p => p.to === name);

test.before(async () => {
  vapid = await generateVapidKeys();
  pushSrv = http.createServer((q, s) => {
    const chunks = [];
    q.on('data', c => chunks.push(c));
    q.on('end', () => {
      const to = q.url.split('/').pop(), d = devices[to];
      if (gone.has(to)) { s.statusCode = 410; return s.end(); }
      let body = null;
      try { body = JSON.parse(ece.decrypt(Buffer.concat(chunks), { version: 'aes128gcm', privateKey: d.ecdh, authSecret: d.auth }).toString()); } catch { body = 'undecryptable'; }
      pushes.push({ to, body, vapid: q.headers.authorization || '', urgency: q.headers.urgency, enc: q.headers['content-encoding'] });
      s.statusCode = 201; s.end();
    });
  }).listen(PUSH);
  ntfySrv = http.createServer((q, s) => { let b = ''; q.on('data', c => b += c); q.on('end', () => { ntfy.push({ m: q.method, b: b && JSON.parse(b) }); s.end('{}'); }); }).listen(NTFY);
  const vars = { ALLOWED_ORIGINS: APP, ALLOWED_PROJECTS: P, FIRESTORE_ORIGIN: FS, RELAY_EMULATOR: '1', NTFY_BASE: `http://127.0.0.1:${NTFY}`, NTFY_FORWARD: '1', PUSH_TEST_HOSTS: `127.0.0.1:${PUSH}`, VAPID_PUBLIC_KEY: vapid.publicKey, VAPID_PRIVATE_KEY: vapid.privateKey };
  const dir = fileURLToPath(new URL('../worker/', import.meta.url));
  worker = spawn(dir + 'node_modules/.bin/wrangler', ['dev', '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', '/tmp/ganim-worker-test-' + rnd(6), ...Object.entries(vars).flatMap(([k, v]) => ['--var', `${k}:${v}`])], { cwd: dir, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' }, stdio: 'ignore' });
  for (let i = 0; i < 300; i++) { try { if ((await fetch(R + 'healthz')).ok) return; } catch {} await sleep(200); }
  throw new Error('worker did not start');
});
test.after(() => { worker?.kill(); pushSrv?.close(); ntfySrv?.close(); });

test('followers of a tenant topic get an encrypted Web Push; strangers, other tenants and bad sign-ins are refused', async () => {
  const mgr = await user(), kabat = await user(), teacher = await user(true), stranger = await user(), other = await user();
  const nt = 'gandev' + rnd(24), oid = 'wk' + rnd(8), nt2 = 'gandev' + rnd(24), oid2 = 'wk' + rnd(8);
  assert.equal((await put(`orgs/${oid}`, { nt: S(nt), admins: A([mgr.uid]), viewers: A([kabat.uid]), owner: S(kabat.uid) })).status, 200);
  assert.equal((await put(`orgs/${oid2}`, { nt: S(nt2), admins: A([other.uid]) })).status, 200);
  assert.equal((await put(`orgs/${oid}/members/${teacher.uid}`, { role: S('teacher'), key: S('k'), at: { integerValue: String(Date.now()) } })).status, 200);

  const key = await fetch(R + 'key', { headers: { Origin: APP } });
  assert.equal((await key.json()).publicKey, vapid.publicKey);
  assert.equal(key.headers.get('access-control-allow-origin'), APP);

  assert.equal((await follow(mgr.tok, [nt + 'm'], device('mgr'))).status, 200, 'manager follows her topic');
  assert.equal((await follow(kabat.tok, [nt + 'o'], device('kabat'))).status, 200, 'officer follows his topic');
  assert.equal((await follow(teacher.tok, [nt + 'gabc12'], device('rina'), { oid })).status, 200, 'teacher follows her topic');
  assert.equal((await follow(stranger.tok, [nt + 'm'], device('stranger'), { oid })).status, 403, 'stranger cannot follow');
  assert.equal((await follow(other.tok, [nt2 + 'm', nt + 'm'], device('other'))).status, 403, 'one foreign topic refuses the whole list');
  assert.equal((await follow(mgr.tok, [nt + 'm'], { endpoint: 'https://evil.example/p', keys: device('x').keys })).status, 400, 'push endpoint must be a browser push service');
  assert.equal((await follow('', [nt + 'm'], device('anon'))).status, 401, 'unsigned');

  assert.equal((await send(kabat.tok, nt + 'gabc12', { sid: 'ping1' })).status, 200, 'officer to a teacher');
  assert.equal((await send(teacher.tok, nt + 'm', { oid, sid: 'late1' })).status, 200, 'teacher to her manager');
  await sleep(300);
  assert.deepEqual(got('rina').map(p => p.body), [{ title: 'כותרת', body: 'הודעה ping1', url: APP + '/', tag: 'ping1' }]);
  assert.equal(got('mgr').length, 1);
  assert.equal(got('kabat').length, 0, 'only the addressed topic rings');
  assert.match(got('rina')[0].vapid, /^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=/);
  assert.equal(got('rina')[0].urgency, 'high');
  assert.equal(got('rina')[0].enc, 'aes128gcm');
  assert.equal(ntfy.filter(n => n.m === 'POST').length, 2, 'ntfy app followers get it too');

  const n = pushes.length;
  assert.equal((await send(teacher.tok, nt2 + 'm', { oid })).status, 403, 'teacher into another tenant');
  assert.equal((await send(stranger.tok, nt + 'm', { oid })).status, 403, 'stranger');
  assert.equal((await send(other.tok, nt + 'm')).status, 403, 'other tenant manager');
  assert.equal((await send('', nt + 'm')).status, 401, 'unsigned');
  assert.equal((await send(mgr.tok, nt + 'm', { origin: 'https://evil.example' })).status, 403, 'foreign origin');
  assert.equal((await send(mgr.tok, nt + 'm', { origin: '' })).status, 200, 'the Android app sends without a browser origin');
  await sleep(300);
  assert.equal(pushes.length, n + 1);
});

test('timed alerts ring at their time, a cancel stops them, and an unsubscribed device is dropped', async () => {
  const mgr = await user(), nt = 'gandev' + rnd(24), oid = 'wk' + rnd(8);
  assert.equal((await put(`orgs/${oid}`, { nt: S(nt), admins: A([mgr.uid]) })).status, 200);
  assert.equal((await follow(mgr.tok, [nt + 'm', nt + 'o'], device('m2'))).status, 200);
  const at = Math.round(Date.now() / 1000) + 6;
  assert.equal((await send(mgr.tok, nt + 'm', { sid: 'due1', delay: at })).status, 200);
  assert.equal((await send(mgr.tok, nt + 'm', { sid: 'due2', delay: at })).status, 200);
  assert.equal((await send(mgr.tok, nt + 'o', { sid: 'due3', delay: at })).status, 200);
  const cx = await send(mgr.tok, nt + 'm', { sid: 'due2', del: true });
  assert.equal(cx.status, 200, 'cancel');
  assert.equal(await cx.text(), 'ok', 'a waiting alert was removed');
  const nx = await send(mgr.tok, nt + 'm', { sid: 'nothing', del: true });
  assert.equal(nx.status, 200, 'cancelling an unknown alert is fine');
  assert.equal(await nx.text(), 'gone');
  await sleep(2000);
  assert.equal(got('m2').length, 0, 'nothing before its time');
  for (let i = 0; i < 40 && got('m2').length < 2; i++) await sleep(250);
  await sleep(1500);
  assert.deepEqual(got('m2').map(p => p.body.tag).sort(), ['due1', 'due3'], 'the cancelled one never rings');
  assert.ok(Date.now() / 1000 >= at - 1);

  assert.equal((await send(mgr.tok, nt + 'm', { delay: Math.round(Date.now() / 1000) + 4 * 86400 })).status, 400, 'more than three days ahead');
  gone.add('m2');
  assert.equal((await send(mgr.tok, nt + 'm', { sid: 'g1' })).status, 200);
  gone.delete('m2');
  const before = got('m2').length;
  assert.equal((await send(mgr.tok, nt + 'm', { sid: 'g2' })).status, 200);
  await sleep(300);
  assert.equal(got('m2').length, before, 'a device the push service says is gone is not tried again');

  assert.equal((await follow(mgr.tok, [nt + 'o'], device('m3'))).status, 200);
  const r = await fetch(R + 'sub', { method: 'DELETE', headers: H(mgr.tok), body: JSON.stringify({ topics: [], sub: { endpoint: `http://127.0.0.1:${PUSH}/p/m3`, keys: { p256dh: 'x', auth: 'y' } } }) });
  assert.equal(r.status, 400, 'a malformed subscription is refused even for removal');
  const sub = { endpoint: `http://127.0.0.1:${PUSH}/p/m3`, keys: { p256dh: b64u(devices.m3.ecdh.getPublicKey()), auth: b64u(devices.m3.auth) } };
  // another user cannot delete mgr's subscription even with empty topics
  const attacker = await user();
  assert.equal((await fetch(R + 'sub', { method: 'DELETE', headers: H(attacker.tok), body: JSON.stringify({ topics: [], sub }) })).status, 200);
  const beforeAttacker = got('m3').length;
  assert.equal((await send(mgr.tok, nt + 'o', { sid: 'stillmine' })).status, 200);
  await sleep(300);
  assert.equal(got('m3').length, beforeAttacker + 1, 'another user cannot delete my subscription via DELETE /sub');
  // owner deletes her own subscription
  assert.equal((await fetch(R + 'sub', { method: 'DELETE', headers: H(mgr.tok), body: JSON.stringify({ topics: [], sub }) })).status, 200);
  const beforeAfter = got('m3').length;
  assert.equal((await send(mgr.tok, nt + 'o', { sid: 'after' })).status, 200);
  await sleep(300);
  assert.equal(got('m3').length, beforeAfter, 'unsubscribed device gets nothing');
});

test('security hardening: credentials in push endpoint rejected, per-topic job cap enforced', async () => {
  const mgr = await user(), nt = 'gandev' + rnd(24), oid = 'wk' + rnd(8);
  assert.equal((await put(`orgs/${oid}`, { nt: S(nt), admins: A([mgr.uid]) })).status, 200);

  const credSub = { endpoint: 'https://user:pass@fcm.googleapis.com/fcm/send/abc', keys: device('cred').keys };
  assert.equal((await follow(mgr.tok, [nt + 'm'], credSub)).status, 400, 'push endpoint with credentials rejected');

  const future = Math.round(Date.now() / 1000) + 3600;
  for (let i = 0; i < 200; i++) {
    assert.equal((await send(mgr.tok, nt + 'm', { sid: 'cap' + i, delay: future })).status, 200, `job ${i} accepted`);
  }
  assert.equal((await send(mgr.tok, nt + 'm', { sid: 'cap0', delay: future + 60 })).status, 200, 'updating existing sid still allowed');
  assert.equal((await send(mgr.tok, nt + 'm', { sid: 'cap_overflow', delay: future })).status, 422, '201st distinct pending job rejected as non-retryable 422');
  assert.equal((await send(mgr.tok, nt + 'm', { sid: 'urgent_now' })).status, 200, 'immediate urgent alerts still deliver when scheduled topic is full');
  assert.equal((await send(mgr.tok, nt + 'm', { sid: 'cap0', del: true })).status, 200, 'cancellations still work when scheduled topic is full');
});
