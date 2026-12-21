// The ntfy relay: only a signed-in member of the tenant that owns a topic may publish to it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { handle, parseRequest, topicCandidates, makeLimiter } = createRequire(import.meta.url)('../relay/relay.js');

const NT = 'gandev' + 'a'.repeat(24);
const ORG = { oid: 'o1', nt: NT, admins: ['mgr'], viewers: ['kabat'] };
const NOW = 1_797_870_000_000;
const sent = [];
const deps = (over = {}) => ({
  allowedOrigins: ['https://ganim-app-dev.web.app'],
  clickHosts: ['ganim-app-dev.web.app'],
  now: () => NOW,
  allow: () => true,
  verifyToken: async t => ({ tMgr: 'mgr', tKabat: 'kabat', tTeacher: 'teacher', tOther: 'other' })[t] || null,
  orgForTopic: async c => (c.includes(NT) ? ORG : null),
  isMember: async (oid, uid) => oid === 'o1' && uid === 'teacher',
  forward: async p => { sent.push(p); return 200; },
  ...over,
});
const post = (tok, body, origin = 'https://ganim-app-dev.web.app') =>
  ({ method: 'POST', path: '/', origin, authorization: tok ? 'Bearer ' + tok : '', body: JSON.stringify(body) });
const msg = (topic, extra = {}) => ({ topic, sequence_id: 'sg1', title: 'מיקום לא מתעדכן', message: 'נא לבדוק', click: 'https://ganim-app-dev.web.app/', priority: 5, ...extra });

test('every member role publishes to its own tenant topics', async () => {
  sent.length = 0;
  for (const [tok, topic] of [['tMgr', NT + 'm'], ['tKabat', NT + 'o'], ['tTeacher', NT + 'g1abc9z']]) {
    const r = await handle(post(tok, msg(topic)), deps());
    assert.equal(r.status, 200, tok);
  }
  assert.equal(sent.length, 3);
  assert.equal(sent[0].msg.priority, 5);
  assert.deepEqual(sent[0].msg.tags, ['warning']);
});

test('no sign-in, a bad token, another tenant or an unknown topic is refused and nothing is sent', async () => {
  sent.length = 0;
  assert.equal((await handle(post('', msg(NT + 'm')), deps())).status, 401);
  assert.equal((await handle(post('forged', msg(NT + 'm')), deps())).status, 401);
  assert.equal((await handle(post('tOther', msg(NT + 'm')), deps())).status, 403);
  assert.equal((await handle(post('tMgr', msg('gandev' + 'b'.repeat(24) + 'm')), deps())).status, 403);
  assert.equal((await handle(post('tMgr', msg('x')), deps())).status, 403);
  assert.equal(sent.length, 0);
});

test('foreign origins, links to other sites, bad ids and far delays are refused', async () => {
  sent.length = 0;
  assert.equal((await handle(post('tMgr', msg(NT + 'm'), 'https://evil.example'), deps())).status, 403);
  assert.equal((await handle(post('tMgr', msg(NT + 'm', { click: 'https://evil.example/x' })), deps())).status, 400);
  assert.equal((await handle(post('tMgr', msg(NT + 'm', { click: 'javascript:alert(1)' })), deps())).status, 400);
  assert.equal((await handle(post('tMgr', msg(NT + 'm/../x')), deps())).status, 400);
  assert.equal((await handle(post('tMgr', msg(NT + 'm', { delay: String(NOW / 1000 + 4 * 86400) })), deps())).status, 400);
  assert.equal((await handle({ method: 'PUT', path: '/', origin: '', authorization: 'Bearer tMgr', body: '{}' }, deps())).status, 400);
  assert.equal(sent.length, 0);
});

test('scheduled sends keep their time, cancels go through, and texts are capped', async () => {
  sent.length = 0;
  const at = Math.round(NOW / 1000) + 600;
  assert.equal((await handle(post('tMgr', msg(NT + 'm', { delay: String(at), title: 'x'.repeat(500), message: 'y'.repeat(5000), priority: 1 })), deps())).status, 200);
  assert.equal(sent[0].msg.delay, String(at));
  assert.equal(sent[0].msg.title.length, 120);
  assert.equal(sent[0].msg.message.length, 1000);
  assert.equal(sent[0].msg.priority, 5);
  const del = await handle({ method: 'DELETE', path: '/' + NT + 'm/sg1', origin: '', authorization: 'Bearer tMgr' }, deps());
  assert.equal(del.status, 200);
  assert.deepEqual(sent[1], { op: 'del', topic: NT + 'm', sid: 'sg1', uid: 'mgr' });
  const gone = await handle({ method: 'DELETE', path: '/' + NT + 'm/sg1', origin: '', authorization: 'Bearer tMgr' }, deps({ forward: async () => 404 }));
  assert.equal(gone.status, 200);
});

test('preflight answers only the app origins; the rate limit and upstream errors are passed on for a retry', async () => {
  assert.equal((await handle({ method: 'OPTIONS', origin: 'https://ganim-app-dev.web.app' }, deps())).status, 204);
  assert.equal((await handle({ method: 'OPTIONS', origin: 'https://evil.example' }, deps())).status, 403);
  assert.equal((await handle(post('tMgr', msg(NT + 'm')), deps({ allow: () => false }))).status, 429);
  assert.equal((await handle(post('tMgr', msg(NT + 'm')), deps({ forward: async () => 500 }))).status, 502);
  assert.equal((await handle(post('tMgr', msg(NT + 'm')), deps({ forward: async () => 429 }))).status, 429);
  const lim = makeLimiter(2, 1000);
  assert.deepEqual([lim('u', 0), lim('u', 1), lim('u', 2), lim('u', 1500)], [true, true, false, true]);
});

test('the tenant prefix is found from the topic for every role', () => {
  for (const s of ['m', 'o', 'g1abc9z']) assert.ok(topicCandidates(NT + s).includes(NT), s);
  assert.equal(parseRequest('DELETE', '/a/b/c', null, NOW, []).error, 'bad_path');
});

test('security hardening: malformed DELETE encoding returns 400, oversized click rejected, rate limit runs before org lookup, project forwarded', async () => {
  sent.length = 0;
  assert.equal(parseRequest('DELETE', '/%E0%A4%A/sg1', null, NOW, []).error, 'bad_path');
  assert.equal((await handle({ method: 'DELETE', path: '/%E0%A4%A/sg1', origin: '', authorization: 'Bearer tMgr' }, deps())).status, 400);

  const hugeClick = 'https://ganim-app-dev.web.app/' + 'a'.repeat(1100);
  assert.equal((await handle(post('tMgr', msg(NT + 'm', { click: hugeClick })), deps())).status, 400);

  let orgLookups = 0;
  const r429 = await handle(post('tMgr', msg(NT + 'm')), deps({
    allow: () => false,
    orgForTopic: async () => { orgLookups++; return ORG; },
  }));
  assert.equal(r429.status, 429);
  assert.equal(orgLookups, 0, 'rate limiter must block before Firestore orgForTopic queries');

  const rProj = await handle(post('tMgr', msg(NT + 'm')), deps({
    verifyToken: async () => ({ uid: 'mgr', project: 'eilontomerrest' }),
  }));
  assert.equal(rProj.status, 200);
  assert.equal(sent.at(-1).project, 'eilontomerrest', 'project is forwarded to isolate DEV and PROD hubs');
});
