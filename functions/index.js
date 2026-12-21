'use strict';
const { onRequest } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');
const { handle, makeLimiter, forwardToNtfy } = require('./relay');

admin.initializeApp();
const db = admin.firestore();
const list = v => String(v || '').split(',').map(s => s.trim()).filter(Boolean);
const allowedOrigins = list(process.env.ALLOWED_ORIGINS);
const clickHosts = allowedOrigins.map(o => new URL(o).hostname);
const allow = makeLimiter(Number(process.env.RATE_MAX || 120), 10 * 60000);

exports.ntfy = onRequest({ region: process.env.RELAY_REGION || 'europe-west1', maxInstances: 3, memory: '256MiB', timeoutSeconds: 20 }, async (req, res) => {
  const out = await handle({
    method: req.method,
    path: req.path.replace(/^\/ntfy-relay(?=\/|$)/, ''),
    origin: req.get('origin') || '',
    authorization: req.get('authorization') || '',
    body: req.rawBody ? req.rawBody.toString('utf8') : req.body,
  }, {
    allowedOrigins,
    clickHosts,
    allow,
    verifyToken: async t => (await admin.auth().verifyIdToken(t)).uid,
    orgForTopic: async cands => {
      const s = await db.collection('orgs').where('nt', 'in', cands).limit(1).get();
      if (s.empty) return null;
      const d = s.docs[0];
      return { oid: d.id, ...d.data() };
    },
    isMember: async (oid, uid) => (await db.doc(`orgs/${oid}/members/${uid}`).get()).exists,
    forward: p => forwardToNtfy(p),
  });
  res.set(out.headers || {});
  res.status(out.status).send(out.body || '');
});
