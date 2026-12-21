'use strict';
// Stand-alone ntfy relay (runs on any free Node host, e.g. Render). It holds no Google credentials:
// it checks the member's Firebase sign-in itself and reads the tenant with the member's own token,
// so the Firestore rules decide who may publish to which tenant's topics.
const http = require('node:http');
const crypto = require('node:crypto');
const { handle, makeLimiter, forwardToNtfy } = require('./relay');

const list = v => String(v || '').split(',').map(s => s.trim()).filter(Boolean);
const allowedOrigins = list(process.env.ALLOWED_ORIGINS);
const clickHosts = allowedOrigins.map(o => new URL(o).hostname);
const projects = list(process.env.ALLOWED_PROJECTS);
const FS = process.env.FIRESTORE_ORIGIN || 'https://firestore.googleapis.com';
const NTFY = process.env.NTFY_BASE || 'https://ntfy.sh';
// unsigned emulator tokens are accepted only when talking to a local emulator
const EMU = process.env.RELAY_EMULATOR === '1' && !FS.includes('googleapis.com');
const CERTS = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const allow = makeLimiter(Number(process.env.RATE_MAX || 120), 10 * 60000);

let certs = { until: 0, keys: {} };
async function publicKeys() {
  if (Date.now() < certs.until) return certs.keys;
  const r = await fetch(CERTS);
  if (!r.ok) throw new Error('certs ' + r.status);
  const age = Number(/max-age=(\d+)/.exec(r.headers.get('cache-control') || '')?.[1] || 3600);
  certs = { until: Date.now() + Math.min(age, 6 * 3600) * 1000, keys: await r.json() };
  return certs.keys;
}
const part = s => JSON.parse(Buffer.from(s, 'base64url').toString('utf8'));

async function verifyToken(t) {
  const parts = String(t).split('.');
  if (parts.length !== 3) return null;
  const [h, p, s = ''] = parts;
  if (!h || !p) return null;
  let head, pay;
  try { head = part(h); pay = part(p); } catch { return null; }
  const now = Date.now() / 1000;
  if (!projects.includes(pay.aud) || pay.iss !== 'https://securetoken.google.com/' + pay.aud) return null;
  if (!(pay.exp > now) || !(pay.iat <= now + 300) || typeof pay.sub !== 'string' || !pay.sub || pay.sub.length > 128) return null;
  if (!EMU) {
    if (head.alg !== 'RS256' || typeof head.kid !== 'string' || !head.kid) return null;
    const keys = await publicKeys();
    const pem = Object.prototype.hasOwnProperty.call(keys, head.kid) ? keys[head.kid] : null;
    if (!pem || !crypto.verify('RSA-SHA256', Buffer.from(h + '.' + p), crypto.createPublicKey(pem), Buffer.from(s, 'base64url'))) return null;
  }
  return { uid: pay.sub, project: pay.aud };
}

const docsUrl = project => `${FS}/v1/projects/${encodeURIComponent(project)}/databases/(default)/documents`;
const sv = f => f?.stringValue || '';
const arr = f => (f?.arrayValue?.values || []).map(v => v.stringValue).filter(Boolean);
const orgOf = (oid, f) => ({ oid, nt: sv(f?.nt), admins: arr(f?.admins), viewers: arr(f?.viewers) });

// a member reads its own tenant (rules allow only admins and members); officers and managers are also found by their lists
async function orgForTopic(cands, ctx) {
  const H = { Authorization: 'Bearer ' + ctx.token };
  if (/^[A-Za-z0-9_-]{1,64}$/.test(ctx.oid)) {
    const r = await fetch(`${docsUrl(ctx.project)}/orgs/${ctx.oid}`, { headers: H });
    if (r.ok) {
      const o = orgOf(ctx.oid, (await r.json()).fields);
      if (cands.includes(o.nt)) return { ...o, access: true };
    }
  }
  for (const field of ['viewers', 'admins']) {
    const r = await fetch(`${docsUrl(ctx.project)}:runQuery`, {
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

// upstream refusals are logged (status and ntfy's reason only) so a quota problem is visible in the host's logs
async function logged(u, o) {
  const r = await fetch(u, o);
  if (r.status >= 300) console.log(JSON.stringify({ upstream: r.status, method: o.method, reason: (await r.clone().text().catch(() => '')).slice(0, 300) }));
  return r;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'GET' || req.method === 'HEAD') { res.writeHead(url.pathname === '/' || url.pathname === '/healthz' ? 200 : 404); return res.end(req.method === 'GET' ? 'ok' : undefined); }
  let body = '', size = 0;
  req.on('data', c => { size += c.length; if (size > 16384) req.destroy(); else body += c; });
  req.on('end', async () => {
    let out;
    try {
      out = await handle({
        method: req.method,
        path: url.pathname,
        origin: req.headers.origin || '',
        authorization: req.headers.authorization || '',
        oid: String(req.headers['x-ganim-org'] || ''),
        body,
      }, { allowedOrigins, clickHosts, allow, verifyToken, orgForTopic, isMember: async () => false, forward: p => forwardToNtfy(p, logged, NTFY) });
    } catch {
      out = { status: 500, headers: {}, body: 'error' };
    }
    res.writeHead(out.status, { 'Content-Type': 'text/plain', ...(out.headers || {}) });
    res.end(out.body || '');
  });
});

if (require.main === module) {
  const port = Number(process.env.PORT || 8787);
  server.listen(port, () => console.log(JSON.stringify({ relay: 'listening', port, projects, origins: allowedOrigins.length })));
}
module.exports = { server, verifyToken, orgForTopic };
