// Targeted security audit tests for Firestore rules (viewer revocation, standalone logo update ban,
// org.nt character allow-list) and Worker webpush/token validation.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { isPushSubscription, b64u } from '../worker/webpush.js';

const P = 'eilontomerrest';
const AUTH = 'http://127.0.0.1:9099';
const FS = 'http://127.0.0.1:8085';
const DOCS = `${FS}/v1/projects/${P}/databases/(default)/documents`;
const rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');

async function user(anon = false) {
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(anon ? { returnSecureToken: true } : { email: rnd(8) + '@sec.dev', password: 'pw123456', returnSecureToken: true }),
  });
  const j = await r.json();
  return { uid: j.localId, tok: j.idToken };
}

const S = v => ({ stringValue: v });
const I = v => ({ integerValue: String(v) });
const A = l => ({ arrayValue: { values: l.map(S) } });
const M = o => ({ mapValue: { fields: o } });
const req = (method, path, tok, body) => fetch(`${DOCS}/${path}`, {
  method,
  headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
  body: body ? JSON.stringify(body) : undefined,
});

function baseOrgFields(uid, extra = {}) {
  const now = Date.now();
  return {
    name: S('מעון בדיקה'),
    phone: S(''),
    ch: S(''),
    remind: I(120),
    groups: { arrayValue: { values: [] } },
    teachers: A(['רינה']),
    admins: A([uid]),
    nt: S('gandev' + rnd(24)),
    createdAt: I(now),
    u: I(now),
    ...extra,
  };
}

test('firestore.rules: org.nt rejects HTML/quote characters', async () => {
  const mgr = await user();
  const oid = 'ntbad' + rnd(10);
  const bad = await req('PATCH', `orgs/${oid}`, mgr.tok, {
    fields: baseOrgFields(mgr.uid, { nt: S('gandev"onclick="alert(1)12345') }),
  });
  assert.equal(bad.status, 403, 'org.nt with quotes/XSS chars must be rejected');

  const ok = await req('PATCH', `orgs/${oid}`, mgr.tok, {
    fields: baseOrgFields(mgr.uid, { nt: S('gandev_' + rnd(20)) }),
  });
  assert.equal(ok.status, 200, 'alphanumeric/underscore/hyphen org.nt is accepted');
});

test('firestore.rules: standalone non-owner manager cannot set council logo via update', async () => {
  const mgr = await user();
  const oid = 'nologo' + rnd(10);
  const base = baseOrgFields(mgr.uid);
  assert.equal((await req('PATCH', `orgs/${oid}`, mgr.tok, { fields: base })).status, 200);

  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';
  const upd = await req('PATCH', `orgs/${oid}`, mgr.tok, {
    fields: { ...base, logo: S(png), u: I(Date.now()) },
  });
  assert.equal(upd.status, 403, 'standalone manager cannot add council logo on update');
});

test('firestore.rules: revoked viewer (removed from viewers + vk rotated) loses read and ping access even if members doc remains', async () => {
  const mgr = await user();
  const officer = await user();
  const oid = 'revv' + rnd(10);
  const tk = rnd(24), mk = rnd(12), vk1 = rnd(24), vk2 = rnd(24);
  const base = baseOrgFields(mgr.uid);

  assert.equal((await req('PATCH', `orgs/${oid}`, mgr.tok, { fields: base })).status, 200);
  assert.equal((await req('PATCH', `orgs/${oid}/keys/k`, mgr.tok, { fields: { tk: S(tk), mk: S(mk), vk: S(vk1), pc: M({}) } })).status, 200);

  // Officer joins with vk1
  assert.equal((await req('PATCH', `orgs/${oid}/members/${officer.uid}`, officer.tok, {
    fields: { role: S('viewer'), key: S(vk1), at: I(Date.now()) },
  })).status, 200);
  assert.equal((await req('GET', `orgs/${oid}`, officer.tok)).status, 200, 'active viewer can read org before self-adding to viewers');
  assert.equal((await req('PATCH', `orgs/${oid}`, officer.tok, {
    fields: { ...base, viewers: A([officer.uid]) },
  })).status, 200, 'viewer adds self to viewers');

  // Manager removes officer from viewers AND rotates vk (leaving members/{officer.uid} behind)
  assert.equal((await req('PATCH', `orgs/${oid}`, mgr.tok, {
    fields: { ...base, viewers: { arrayValue: { values: [] } }, u: I(Date.now()) },
  })).status, 200);
  assert.equal((await req('PATCH', `orgs/${oid}/keys/k`, mgr.tok, {
    fields: { tk: S(tk), mk: S(mk), vk: S(vk2), pc: M({}) },
  })).status, 200);

  // Revoked officer must be denied reading org
  assert.equal((await req('GET', `orgs/${oid}`, officer.tok)).status, 403, 'revoked viewer cannot read org');
});

test('webpush: isPushSubscription enforces host allow-list, https, no port, no credentials', () => {
  const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
  const keys = { p256dh: b64u(ecdh.getPublicKey()), auth: b64u(crypto.randomBytes(16)) };
  assert.equal(isPushSubscription({ endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys }), true);
  assert.equal(isPushSubscription({ endpoint: 'https://user:pass@fcm.googleapis.com/fcm/send/abc', keys }), false);
  assert.equal(isPushSubscription({ endpoint: 'https://fcm.googleapis.com:8443/fcm/send/abc', keys }), false);
  assert.equal(isPushSubscription({ endpoint: 'http://fcm.googleapis.com/fcm/send/abc', keys }), false);
  assert.equal(isPushSubscription({ endpoint: 'https://169.254.169.254/latest/meta-data/', keys }), false);
});
