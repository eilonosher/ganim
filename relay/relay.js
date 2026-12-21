'use strict';
// Signed-in members of a tenant publish to that tenant's ntfy topics through here,
// because ntfy.sh refuses publishes sent straight from a browser.

const NTFY_BASE = 'https://ntfy.sh';
const SAFE = /^[A-Za-z0-9_-]+$/;
const MAX_DELAY_S = 3 * 24 * 3600;

const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');

// the tenant prefix (org.nt) is followed by m (manager), o (officer) or g<key> (one teacher)
function topicCandidates(topic) {
  const out = [];
  for (let n = topic.length - 1; n >= 8 && out.length < 30; n--) {
    if (/^(m|o|g[A-Za-z0-9]+)$/.test(topic.slice(n))) out.push(topic.slice(0, n));
  }
  return out;
}

function parseRequest(method, path, body, nowMs, clickHosts) {
  if (method === 'DELETE') {
    const parts = String(path || '').split('/').filter(Boolean);
    if (parts.length !== 2) return { error: 'bad_path' };
    const [topic, sid] = parts.map(p => decodeURIComponent(p));
    if (!SAFE.test(topic) || topic.length > 80 || !SAFE.test(sid) || sid.length > 64) return { error: 'bad_ids' };
    return { op: 'del', topic, sid };
  }
  if (method !== 'POST') return { error: 'method' };
  let b = body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { return { error: 'bad_json' }; } }
  if (!b || typeof b !== 'object') return { error: 'bad_json' };
  const topic = str(b.topic, 81), sid = str(b.sequence_id, 65);
  if (!SAFE.test(topic) || topic.length > 80 || (sid && (!SAFE.test(sid) || sid.length > 64))) return { error: 'bad_ids' };
  const msg = { topic, title: str(b.title, 120), message: str(b.message, 1000) || ' ', priority: 5, tags: ['warning'] };
  if (sid) msg.sequence_id = sid;
  if (b.click) {
    let u;
    try { u = new URL(String(b.click)); } catch { return { error: 'bad_click' }; }
    if (u.protocol !== 'https:' || !clickHosts.includes(u.hostname)) return { error: 'bad_click' };
    msg.click = u.toString();
  }
  if (b.delay != null) {
    const at = Number(b.delay);
    const now = Math.floor(nowMs / 1000);
    if (!Number.isFinite(at) || at < now - 60 || at > now + MAX_DELAY_S) return { error: 'bad_delay' };
    msg.delay = String(Math.max(Math.round(at), now + 10));
  }
  return { op: 'post', topic, sid, msg };
}

function cors(origin, allowedOrigins) {
  if (!origin || !allowedOrigins.includes(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Ganim-Org',
    'Access-Control-Max-Age': '3600',
    Vary: 'Origin',
  };
}

function makeLimiter(max = 120, windowMs = 10 * 60000) {
  const hits = new Map();
  return (uid, now = Date.now()) => {
    const list = (hits.get(uid) || []).filter(t => now - t < windowMs);
    if (list.length >= max) { hits.set(uid, list); return false; }
    list.push(now);
    hits.set(uid, list);
    return true;
  };
}

// deps: verifyToken(token) -> uid | { uid, project } | null, orgForTopic(candidates, ctx) -> { oid, nt, admins, viewers, access } | null,
// isMember(oid, uid, ctx) -> bool, forward({ op, topic, sid, msg }) -> http status, allow(uid) -> bool
async function handle(req, deps) {
  const headers = cors(req.origin, deps.allowedOrigins);
  if (req.method === 'OPTIONS') return { status: headers['Access-Control-Allow-Origin'] ? 204 : 403, headers };
  if (req.origin && !headers['Access-Control-Allow-Origin']) return { status: 403, headers, body: 'origin' };
  const token = /^Bearer (.+)$/.exec(req.authorization || '')?.[1];
  const who = token ? await deps.verifyToken(token).catch(() => null) : null;
  const uid = typeof who === 'string' ? who : who?.uid;
  if (!uid) return { status: 401, headers, body: 'auth' };
  const ctx = { token, uid, project: who?.project, oid: req.oid || '' };
  const p = parseRequest(req.method, req.path, req.body, deps.now ? deps.now() : Date.now(), deps.clickHosts);
  if (p.error) return { status: 400, headers, body: p.error };
  const cands = topicCandidates(p.topic);
  const org = cands.length ? await deps.orgForTopic(cands, ctx).catch(() => null) : null;
  if (!org || !p.topic.startsWith(org.nt)) return { status: 403, headers, body: 'topic' };
  const ok = org.access === true || (org.admins || []).includes(uid) || (org.viewers || []).includes(uid) || await deps.isMember(org.oid, uid, ctx).catch(() => false);
  if (!ok) return { status: 403, headers, body: 'member' };
  if (!deps.allow(uid)) return { status: 429, headers, body: 'rate' };
  const st = await deps.forward(p).catch(() => 0);
  if (st >= 200 && st < 300) return { status: 200, headers, body: 'ok' };
  if (st === 404 && p.op === 'del') return { status: 200, headers, body: 'gone' };
  if (st === 429) return { status: 429, headers, body: 'upstream_rate' };
  return { status: 502, headers, body: 'upstream' };
}

async function forwardToNtfy(p, fetchImpl = fetch, base = NTFY_BASE) {
  const r = p.op === 'del'
    ? await fetchImpl(`${base}/${p.topic}/${p.sid}`, { method: 'DELETE' })
    : await fetchImpl(base, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p.msg) });
  return r.status;
}

module.exports = { handle, parseRequest, topicCandidates, makeLimiter, forwardToNtfy, cors };
