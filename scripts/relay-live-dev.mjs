// Live check of the deployed relay against DEV: signed-in DEV officer and manager reach ntfy.sh through it,
// an anonymous stranger and an unsigned request are refused. Run: node scripts/relay-live-dev.mjs [relayUrl]
import assert from 'node:assert/strict';
import fs from 'node:fs';
const RELAY = process.argv[2] || 'https://ganim-alerts.onrender.com/', APP = 'https://ganim-app-dev.web.app', KEY = process.env.DEV_FIREBASE_API_KEY;
if (!KEY) { console.error('DEV_FIREBASE_API_KEY is not set. Run: export DEV_FIREBASE_API_KEY=<DEV web API key from the Firebase console, project eilontomerrest>'); process.exit(1); }
const seed = JSON.parse(fs.readFileSync(new URL('../.dev-seed-output.json', import.meta.url)));
const idt = 'https://identitytoolkit.googleapis.com/v1/accounts:';
const signIn = async a => (await (await fetch(idt + 'signInWithPassword?key=' + KEY, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: a.email, password: a.password, returnSecureToken: true }) })).json()).idToken;
const anon = async () => (await (await fetch(idt + 'signUp?key=' + KEY, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true }) })).json()).idToken;
const g = seed.daycares[0], T = Object.fromEntries(Object.entries(g.notificationTopics).map(([k, v]) => [k, String(v).replace(/^https?:\/\/[^/]+\//, '')]));
const send = (tok, topic, sid, title, extra = {}) => fetch(RELAY, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: APP, ...(tok ? { Authorization: 'Bearer ' + tok } : {}), ...extra }, body: JSON.stringify({ topic, sequence_id: sid, title, message: 'בדיקת שרת ההתראות', click: APP + '/', priority: 5 }) });
async function seen(topic, title) {
  for (let i = 0; i < 15; i++) {
    const t = await (await fetch(`https://ntfy.sh/${topic}/json?poll=1&since=120s`)).text();
    const m = t.split('\n').filter(Boolean).map(l => JSON.parse(l)).find(x => x.event === 'message' && x.title === title);
    if (m) return m;
    await new Promise(r => setTimeout(r, 1000));
  }
  return null;
}
const t0 = Date.now();
const health = await fetch(RELAY + 'healthz');
const wake = Date.now() - t0;
assert.equal(health.status, 200);
const [off, mgr, stranger] = [await signIn(seed.accounts.officer), await signIn(seed.accounts.manager), await anon()];
const r = Math.random().toString(36).slice(2, 7), out = {};
for (const [who, tok, topic] of [['officer->teacher', off, T.teacherRina], ['manager->officer', mgr, T.officer]]) {
  const title = `בדיקה ${who} ${r}`, res = await send(tok, topic, 'live' + r + who.length, title);
  assert.equal(res.status, 200, who + ' ' + await res.text());
  const m = await seen(topic, title);
  assert.ok(m, who + ' reached ntfy.sh');
  assert.equal(m.priority, 5);
  out[who] = 'delivered';
}
assert.equal((await send(stranger, T.manager, 'x' + r, 'x', { 'X-Ganim-Org': g.oid })).status, 403, 'stranger');
assert.equal((await send('', T.manager, 'x' + r, 'x')).status, 401, 'unsigned');
assert.equal((await send(mgr, T.manager, 'x' + r, 'x', { Origin: 'https://evil.example' })).status, 403, 'foreign origin');
const at = Math.round(Date.now() / 1000) + 3600, sid = 'sched' + r;
const sch = await fetch(RELAY, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: APP, Authorization: 'Bearer ' + mgr }, body: JSON.stringify({ topic: T.manager, sequence_id: sid, title: 'מתוזמן ' + r, message: 'm', delay: String(at) }) });
assert.equal(sch.status, 200, 'scheduled');
const del = await fetch(`${RELAY}${T.manager}/${sid}`, { method: 'DELETE', headers: { Origin: APP, Authorization: 'Bearer ' + mgr } });
assert.equal(del.status, 200, 'cancel scheduled');
console.log(JSON.stringify({ relay: RELAY, wakeMs: wake, ...out, refused: ['stranger', 'unsigned', 'foreign origin'], scheduledThenCancelled: true }));
