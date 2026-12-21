// Ganim alerts on Cloudflare Workers (free plan): signed-in members publish to their tenant's topics,
// devices registered for a topic get a Web Push, and timed alerts wait in a Durable Object alarm.
// It holds no Google credentials: the member's own Firebase token reads the tenant, so the Firestore rules decide.
import { DurableObject } from 'cloudflare:workers';
import relay from '../relay/relay.js';
import { sendPush, isPushSubscription } from './webpush.js';

const { handle, makeLimiter, forwardToNtfy, cors } = relay;
const list = v => String(v || '').split(',').map(s => s.trim()).filter(Boolean);
const JWKS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const SUB_DAYS = 60;
const RETRIES = 3;
const MAX_ENDPOINTS_PER_UID = 20;
const MAX_JOBS_PER_TOPIC = 200;
let limiter;
let jwks = { until: 0, keys: {} };

const part = s => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), c => c.charCodeAt(0))));
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), c => c.charCodeAt(0));

async function publicKeys() {
  if (Date.now() < jwks.until) return jwks.keys;
  const r = await fetch(JWKS);
  if (!r.ok) throw new Error('jwks ' + r.status);
  const age = Number(/max-age=(\d+)/.exec(r.headers.get('cache-control') || '')?.[1] || 3600);
  const keys = Object.assign(Object.create(null), Object.fromEntries(((await r.json()).keys || []).map(k => [k.kid, k])));
  jwks = { until: Date.now() + Math.min(age, 6 * 3600) * 1000, keys };
  return keys;
}

export async function verifyToken(t, env) {
  const parts = String(t).split('.');
  if (parts.length !== 3) return null;
  const [h, p, s = ''] = parts;
  if (!h || !p) return null;
  let head, pay;
  try { head = part(h); pay = part(p); } catch { return null; }
  const now = Date.now() / 1000;
  if (!list(env.ALLOWED_PROJECTS).includes(pay.aud) || pay.iss !== 'https://securetoken.google.com/' + pay.aud) return null;
  if (!(pay.exp > now) || !(pay.iat <= now + 300) || typeof pay.sub !== 'string' || !pay.sub || pay.sub.length > 128) return null;
  const emu = env.RELAY_EMULATOR === '1' && env.FIRESTORE_ORIGIN && !env.FIRESTORE_ORIGIN.includes('googleapis.com');
  if (!emu) {
    if (head.alg !== 'RS256' || typeof head.kid !== 'string' || !head.kid) return null;
    const keys = await publicKeys();
    const jwk = Object.prototype.hasOwnProperty.call(keys, head.kid) ? keys[head.kid] : null;
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, bytes(s), new TextEncoder().encode(h + '.' + p))) return null;
  }
  return { uid: pay.sub, project: pay.aud };
}

const sv = f => f?.stringValue || '';
const arr = f => (f?.arrayValue?.values || []).map(v => v.stringValue).filter(Boolean);
const orgOf = (oid, f) => ({ oid, nt: sv(f?.nt), admins: arr(f?.admins), viewers: arr(f?.viewers) });

// a member reads its own tenant (rules allow only admins and members); officers and managers are also found by their lists
async function orgForTopic(cands, ctx, env) {
  const docs = `${env.FIRESTORE_ORIGIN || 'https://firestore.googleapis.com'}/v1/projects/${encodeURIComponent(ctx.project)}/databases/(default)/documents`;
  const H = { Authorization: 'Bearer ' + ctx.token };
  if (/^[A-Za-z0-9_-]{1,64}$/.test(ctx.oid)) {
    const r = await fetch(`${docs}/orgs/${ctx.oid}`, { headers: H });
    if (r.ok) {
      const o = orgOf(ctx.oid, (await r.json()).fields);
      if (cands.includes(o.nt)) return { ...o, access: true };
    }
  }
  for (const field of ['viewers', 'admins']) {
    const r = await fetch(`${docs}:runQuery`, {
      method: 'POST',
      headers: { ...H, 'Content-Type': 'application/json' },
      body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'orgs' }], where: { fieldFilter: { field: { fieldPath: field }, op: 'ARRAY_CONTAINS', value: { stringValue: ctx.uid } } }, limit: 300 } }),
    });
    if (!r.ok) continue;
    for (const row of await r.json()) {
      if (!row.document) continue;
      const o = orgOf(row.document.name.split('/').pop(), row.document.fields);
      if (cands.includes(o.nt)) return o;
    }
  }
  return null;
}

// keep the legacy 'hub' DO for the first configured project so existing subs/alarms are not stranded on cutover,
// while isolating every additional project (e.g. PROD vs DEV) in its own Durable Object
const hub = (env, project) => {
  const legacy = list(env.ALLOWED_PROJECTS)[0];
  const name = !project || project === legacy ? 'hub' : `hub:${project}`;
  return env.HUB.get(env.HUB.idFromName(name));
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('origin') || '';
    const allowedOrigins = list(env.ALLOWED_ORIGINS);
    if (request.method === 'GET' || request.method === 'HEAD') {
      if (url.pathname === '/key') return Response.json({ publicKey: env.VAPID_PUBLIC_KEY || '' }, { headers: cors(origin, allowedOrigins) });
      return new Response(url.pathname === '/' || url.pathname === '/healthz' ? 'ok' : 'not found', { status: url.pathname === '/' || url.pathname === '/healthz' ? 200 : 404 });
    }
    const body = await request.text();
    if (body.length > 16384) return new Response('too_big', { status: 413, headers: cors(origin, allowedOrigins) });
    limiter ||= makeLimiter(Number(env.RATE_MAX || 300), 10 * 60000);
    let out;
    try {
      out = await handle({
        method: request.method,
        path: url.pathname,
        origin,
        authorization: request.headers.get('authorization') || '',
        oid: request.headers.get('x-ganim-org') || '',
        body,
      }, {
        allowedOrigins,
        clickHosts: allowedOrigins.map(o => new URL(o).hostname),
        allow: limiter,
        verifyToken: t => verifyToken(t, env),
        orgForTopic: (c, ctx) => orgForTopic(c, ctx, env),
        isMember: async () => false,
        forward: async p => {
          if ((p.op === 'sub' || p.op === 'unsub') && !isPushSubscription(p.sub, list(env.PUSH_TEST_HOSTS))) return 400;
          return hub(env, p.project).op(p, Date.now());
        },
      });
    } catch {
      out = { status: 500, headers: cors(origin, allowedOrigins), body: 'error' };
    }
    return new Response(out.body || '', { status: out.status, headers: { 'Content-Type': 'text/plain', ...(out.headers || {}) } });
  },
};

export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.env = env;
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS subs (endpoint TEXT NOT NULL, topic TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, uid TEXT, at INTEGER NOT NULL, PRIMARY KEY (endpoint, topic))');
    this.sql.exec('CREATE INDEX IF NOT EXISTS subs_topic ON subs (topic)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS jobs (topic TEXT NOT NULL, sid TEXT NOT NULL, due INTEGER NOT NULL, msg TEXT NOT NULL, tries INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (topic, sid))');
  }

  async op(p, now = Date.now()) {
    if (p.op === 'sub') {
      // the device's full topic list replaces the old one, so a topic it stopped following is dropped
      this.sql.exec('DELETE FROM subs WHERE endpoint = ?', p.sub.endpoint);
      const uid = p.uid || '';
      for (const t of p.topics) this.sql.exec('INSERT INTO subs (endpoint, topic, p256dh, auth, uid, at) VALUES (?, ?, ?, ?, ?, ?)', p.sub.endpoint, t, p.sub.keys.p256dh, p.sub.keys.auth, uid, now);
      this.sql.exec('DELETE FROM subs WHERE at < ?', now - SUB_DAYS * 86400000);
      if (uid) {
        const eps = this.sql.exec('SELECT endpoint, MAX(at) AS last_at FROM subs WHERE uid = ? GROUP BY endpoint ORDER BY last_at DESC', uid).toArray();
        for (const old of eps.slice(MAX_ENDPOINTS_PER_UID)) this.sql.exec('DELETE FROM subs WHERE uid = ? AND endpoint = ?', uid, old.endpoint);
      }
      return 200;
    }
    if (p.op === 'unsub') {
      const uid = p.uid || '';
      if (p.topics.length) for (const t of p.topics) this.sql.exec('DELETE FROM subs WHERE endpoint = ? AND topic = ? AND uid = ?', p.sub.endpoint, t, uid);
      else this.sql.exec('DELETE FROM subs WHERE endpoint = ? AND uid = ?', p.sub.endpoint, uid);
      return 200;
    }
    if (p.op === 'del') {
      const gone = this.sql.exec('DELETE FROM jobs WHERE topic = ? AND sid = ?', p.topic, p.sid).rowsWritten;
      await this.arm();
      return gone ? 200 : 404;
    }
    const { delay, ...msg } = p.msg;
    const due = delay ? Number(delay) * 1000 : 0;
    if (p.sid && due > now + 5000) {
      const exists = this.sql.exec('SELECT 1 FROM jobs WHERE topic = ? AND sid = ?', p.topic, p.sid).toArray().length > 0;
      if (!exists) {
        const cnt = this.sql.exec('SELECT COUNT(*) AS c FROM jobs WHERE topic = ?', p.topic).one().c;
        if (cnt >= MAX_JOBS_PER_TOPIC) return 422;
      }
      this.sql.exec('INSERT OR REPLACE INTO jobs (topic, sid, due, msg, tries) VALUES (?, ?, ?, ?, 0)', p.topic, p.sid, due, JSON.stringify(msg));
      await this.arm();
      return 200;
    }
    if (p.sid) { this.sql.exec('DELETE FROM jobs WHERE topic = ? AND sid = ?', p.topic, p.sid); await this.arm(); }
    return this.deliver(p.topic, msg);
  }

  // 200 when the alert reached at least one device or nobody follows the topic; 502 when every attempt failed
  async deliver(topic, msg) {
    const subs = this.sql.exec('SELECT endpoint, p256dh, auth FROM subs WHERE topic = ?', topic).toArray();
    const payload = JSON.stringify({ title: msg.title || 'טיולים', body: msg.message, url: msg.click || '', tag: msg.sequence_id || topic });
    const vapid = { publicKey: this.env.VAPID_PUBLIC_KEY, privateKey: this.env.VAPID_PRIVATE_KEY, subject: this.env.VAPID_SUBJECT || 'mailto:alerts@ganim.app' };
    const results = await Promise.all(subs.map(s => sendPush({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, vapid).catch(() => 0)));
    results.forEach((st, i) => { if (st === 404 || st === 410) this.sql.exec('DELETE FROM subs WHERE endpoint = ?', subs[i].endpoint); });
    let ntfy = 0;
    if (this.env.NTFY_FORWARD === '1') {
      ntfy = await forwardToNtfy({ op: 'post', topic, msg }, fetch, this.env.NTFY_BASE || 'https://ntfy.sh').catch(() => 0);
      if (ntfy >= 300) console.log(JSON.stringify({ ntfy, topic: topic.slice(0, 6) }));
    }
    const pushed = results.filter(st => st >= 200 && st < 300).length;
    const failed = results.filter(st => !(st >= 200 && st < 300) && st !== 404 && st !== 410).length;
    if (failed) console.log(JSON.stringify({ pushFailed: failed, codes: [...new Set(results)] }));
    return pushed || (ntfy >= 200 && ntfy < 300) || !failed ? 200 : 502;
  }

  async arm() {
    const next = this.sql.exec('SELECT MIN(due) AS d FROM jobs').one().d;
    if (next == null) { await this.ctx.storage.deleteAlarm(); return; }
    const cur = await this.ctx.storage.getAlarm();
    if (cur == null || cur > next || cur < Date.now() - 60000) await this.ctx.storage.setAlarm(next);
  }

  async alarm() {
    const now = Date.now();
    const due = this.sql.exec('SELECT topic, sid, msg, tries FROM jobs WHERE due <= ? ORDER BY due LIMIT 100', now + 1000).toArray();
    for (const j of due) {
      // claimed first, so a cancel arriving during delivery can't be overwritten
      this.sql.exec('DELETE FROM jobs WHERE topic = ? AND sid = ?', j.topic, j.sid);
      const st = await this.deliver(j.topic, JSON.parse(j.msg)).catch(() => 502);
      if (st !== 200 && j.tries + 1 < RETRIES) this.sql.exec('INSERT OR IGNORE INTO jobs (topic, sid, due, msg, tries) VALUES (?, ?, ?, ?, ?)', j.topic, j.sid, now + 60000, j.msg, j.tries + 1);
    }
    const next = this.sql.exec('SELECT MIN(due) AS d FROM jobs').one().d;
    if (next != null) await this.ctx.storage.setAlarm(Math.max(next, Date.now() + 1000));
  }
}
