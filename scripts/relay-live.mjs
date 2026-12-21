// Live check of the ntfy relay on the local emulators: a signed-in admin's alert reaches ntfy.sh through it,
// a stranger and an unsigned request are refused. Run: firebase emulators:exec --only auth,firestore,functions --project eilontomerrest "node scripts/relay-live.mjs"
import assert from 'node:assert/strict';
const P = 'eilontomerrest', AUTH = 'http://127.0.0.1:9099', FS = 'http://127.0.0.1:8085';
const FN = `http://127.0.0.1:5001/${P}/${process.env.RELAY_REGION || 'europe-west1'}/ntfy/`;
const rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
async function signUp() {
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: rnd(8) + '@t.dev', password: 'pw123456', returnSecureToken: true }) });
  return r.json();
}
const admin = await signUp(), stranger = await signUp();
const nt = 'gandev' + rnd(24), oid = 'relay' + rnd(6);
const put = await fetch(`${FS}/v1/projects/${P}/databases/(default)/documents/orgs/${oid}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { nt: { stringValue: nt }, admins: { arrayValue: { values: [{ stringValue: admin.localId }] } } } }) });
assert.equal(put.status, 200);
const topic = nt + 'm', sid = 's' + rnd(8), title = 'בדיקת שרת התראות ' + rnd(4);
const send = (tok, body = { topic, sequence_id: sid, title, message: 'הגיע דרך השרת', click: 'https://ganim-app-dev.web.app/' }) =>
  fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) });
assert.equal((await send('')).status, 401, 'unsigned');
assert.equal((await send(stranger.idToken)).status, 403, 'stranger');
const ok = await send(admin.idToken);
assert.equal(ok.status, 200, 'admin ' + await ok.text());
let got = null;
for (let i = 0; i < 10 && !got; i++) {
  const t = await (await fetch(`https://ntfy.sh/${topic}/json?poll=1&since=60s`)).text();
  got = t.split('\n').filter(Boolean).map(l => JSON.parse(l)).find(m => m.event === 'message' && m.title === title);
  if (!got) await new Promise(r => setTimeout(r, 1000));
}
assert.ok(got, 'message on ntfy.sh');
assert.equal(got.priority, 5);
assert.equal(got.click, 'https://ganim-app-dev.web.app/');
const del = await fetch(FN + topic + '/' + sid, { method: 'DELETE', headers: { Authorization: 'Bearer ' + admin.idToken } });
assert.equal(del.status, 200, 'delete');
console.log(JSON.stringify({ relay: 'ok', delivered: got.id, topicLen: topic.length }));
