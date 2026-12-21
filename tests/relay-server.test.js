// The stand-alone relay against the Auth/Firestore emulators: the Firestore rules decide who may publish.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const P = 'eilontomerrest', AUTH = 'http://127.0.0.1:9099', FS = 'http://127.0.0.1:8085', PORT = 8799;
const R = `http://127.0.0.1:${PORT}/`, APP = 'https://ganim-app-dev.web.app';
const rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
const got = [];
let fake, relay;

async function user(anon) {
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(anon ? { returnSecureToken: true } : { email: rnd(8) + '@t.dev', password: 'pw123456', returnSecureToken: true }) });
  const j = await r.json();
  return { uid: j.localId, tok: j.idToken };
}
const S = v => ({ stringValue: v }), A = l => ({ arrayValue: { values: l.map(S) } });
const put = (path, fields) => fetch(`${FS}/v1/projects/${P}/databases/(default)/documents/${path}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }) });
const send = (tok, topic, { oid = '', origin = APP, sid = 's' + rnd(6), del = false } = {}) => fetch(del ? R + topic + '/' + sid : R, {
  method: del ? 'DELETE' : 'POST',
  headers: { 'Content-Type': 'application/json', Origin: origin, ...(tok ? { Authorization: 'Bearer ' + tok } : {}), ...(oid ? { 'X-Ganim-Org': oid } : {}) },
  body: del ? undefined : JSON.stringify({ topic, sequence_id: sid, title: 't', message: 'm', click: APP + '/' }),
});

test.before(async () => {
  fake = http.createServer((q, s) => { let b = ''; q.on('data', c => b += c); q.on('end', () => { got.push({ m: q.method, u: q.url, b: b && JSON.parse(b) }); s.end('{}'); }); }).listen(8798);
  relay = spawn(process.execPath, [fileURLToPath(new URL('../relay/server.js', import.meta.url))], { env: { ...process.env, PORT: String(PORT), ALLOWED_ORIGINS: APP, ALLOWED_PROJECTS: P, FIRESTORE_ORIGIN: FS, RELAY_EMULATOR: '1', NTFY_BASE: 'http://127.0.0.1:8798' }, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(R + 'healthz')).ok) return; } catch {} await new Promise(r => setTimeout(r, 100)); }
  throw new Error('relay did not start');
});
test.after(() => { relay?.kill(); fake?.close(); });

test('manager, officer and teacher publish to their tenant; strangers, other tenants and bad sign-ins are refused', async () => {
  const mgr = await user(), kabat = await user(), teacher = await user(true), stranger = await user(), other = await user();
  const nt = 'gandev' + rnd(24), oid = 'rel' + rnd(8), nt2 = 'gandev' + rnd(24), oid2 = 'rel' + rnd(8);
  assert.equal((await put(`orgs/${oid}`, { nt: S(nt), admins: A([mgr.uid]), viewers: A([kabat.uid]), owner: S(kabat.uid) })).status, 200);
  assert.equal((await put(`orgs/${oid2}`, { nt: S(nt2), admins: A([other.uid]) })).status, 200);
  assert.equal((await put(`orgs/${oid}/members/${teacher.uid}`, { role: S('teacher'), key: S('k'), at: { integerValue: String(Date.now()) } })).status, 200);
  got.length = 0;
  assert.equal((await send(mgr.tok, nt + 'm')).status, 200, 'manager');
  assert.equal((await send(kabat.tok, nt + 'gabc12')).status, 200, 'officer to a teacher');
  assert.equal((await send(teacher.tok, nt + 'o', { oid })).status, 200, 'teacher with her tenant');
  assert.equal(got.length, 3);
  assert.equal(got[0].b.priority, 5);
  assert.equal(got[0].b.click, APP + '/');
  assert.equal((await send(teacher.tok, nt + 'o')).status, 403, 'teacher without the tenant id is not found');
  assert.equal((await send(teacher.tok, nt2 + 'm', { oid })).status, 403, 'teacher into another tenant');
  assert.equal((await send(teacher.tok, nt2 + 'm', { oid: oid2 })).status, 403, 'teacher naming another tenant');
  assert.equal((await send(stranger.tok, nt + 'm', { oid })).status, 403, 'stranger');
  assert.equal((await send(other.tok, nt + 'm')).status, 403, 'other tenant manager');
  assert.equal((await send('', nt + 'm')).status, 401, 'unsigned');
  assert.equal((await send(mgr.tok.slice(0, -4) + 'xxxx', nt + 'm')).status === 200, false, 'tampered token');
  assert.equal((await send(mgr.tok, nt + 'm', { origin: 'https://evil.example' })).status, 403, 'foreign origin');
  assert.equal(got.length, 3, 'nothing else reached ntfy');
  const sid = 'cancel' + rnd(4);
  assert.equal((await send(mgr.tok, nt + 'm', { sid, del: true })).status, 200, 'cancel');
  assert.deepEqual(got.at(-1), { m: 'DELETE', u: `/${nt}m/${sid}`, b: '' });
  const pre = await fetch(R, { method: 'OPTIONS', headers: { Origin: APP } });
  assert.equal(pre.status, 204);
  assert.match(pre.headers.get('access-control-allow-headers'), /X-Ganim-Org/);
});
