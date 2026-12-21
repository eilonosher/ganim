#!/usr/bin/env node
// Deterministic DEV seed & reset script for ganim.
// Seeds fake council, officer, manager(s), teacher(s), groups, attendance, active trips, and isolated ntfy topics.
// SAFETY: Hard-blocked from ever running against production (gan-tiyulim-db) or any production host.
//
// Usage:
//   node scripts/seed-dev.js                          # seed local Firebase emulators (default, safe)
//   node scripts/seed-dev.js --reset --confirm        # wipe & re-seed local emulators
//   GOOGLE_TOKEN=... DEV_FIREBASE_API_KEY=... node scripts/seed-dev.js --target=dev
//   node scripts/seed-dev.js --json                   # emit machine-readable JSON summary to stdout
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DEV_PROJECT_ID, assertNotProduction } = require('./env-guard');

const ARGS = process.argv.slice(2);
const TARGET = (ARGS.find(a => a.startsWith('--target=')) || '--target=emulator').slice('--target='.length);
const RESET = ARGS.includes('--reset');
const CONFIRM = ARGS.includes('--confirm');
const JSON_OUT = ARGS.includes('--json');

const PROJECT = process.env.PROJECT || DEV_PROJECT_ID;
const FIRESTORE_URL = process.env.FIRESTORE_URL || (TARGET === 'emulator' ? 'http://127.0.0.1:8085' : 'https://firestore.googleapis.com');
const AUTH_URL = process.env.AUTH_URL || (TARGET === 'emulator' ? 'http://127.0.0.1:9099/identitytoolkit.googleapis.com' : 'https://identitytoolkit.googleapis.com');
const APP_URL = process.env.APP_URL || (TARGET === 'emulator' ? 'http://127.0.0.1:8080' : 'https://ganim-app-dev.web.app');

// HARD SAFETY CHECK — impossible to bypass against production
assertNotProduction({
  projectId: PROJECT,
  url: APP_URL,
  firestoreUrl: FIRESTORE_URL,
  authUrl: AUTH_URL,
  action: RESET ? 'seed-dev --reset' : 'seed-dev',
});

if (TARGET !== 'emulator' && TARGET !== 'dev') {
  console.error(`Invalid --target=${TARGET}. Allowed: emulator, dev`);
  process.exit(1);
}

const API_KEY = TARGET === 'emulator' ? 'demo-ganim-dev-emulator-key' : (process.env.DEV_FIREBASE_API_KEY || '');
const FS_TOKEN = TARGET === 'emulator' ? 'owner' : (process.env.GOOGLE_TOKEN || '');

if (TARGET === 'dev' && (!API_KEY || !FS_TOKEN)) {
  console.error('For --target=dev, set both DEV_FIREBASE_API_KEY and GOOGLE_TOKEN (from `gcloud auth print-access-token`).');
  process.exit(1);
}

const DB = `projects/${PROJECT}/databases/(default)`;
const FS_BASE = `${FIRESTORE_URL}/v1/${DB}`;
const FS_HEADERS = { 'content-type': 'application/json', authorization: `Bearer ${FS_TOKEN}` };

const fv = v => v == null ? { nullValue: null }
  : typeof v === 'boolean' ? { booleanValue: v }
  : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : typeof v === 'string' ? { stringValue: v }
  : Array.isArray(v) ? { arrayValue: { values: v.map(fv) } }
  : { mapValue: { fields: fields(v) } };
const fields = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, fv(v)]));
const docWrite = (docPath, data) => ({ update: { name: `${DB}/documents/${docPath}`, fields: fields(data) } });

const nameKey = n => [...String(n || '')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
const monthOf = ms => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const dayOf = ms => new Date(ms).toISOString().slice(0, 10);

async function ensureAuthUser(email, password, displayName) {
  const signUpRes = await fetch(`${AUTH_URL}/v1/accounts:signUp?key=${encodeURIComponent(API_KEY)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password, displayName, returnSecureToken: true }),
  });
  const signUpBody = await signUpRes.json();
  if (signUpRes.ok && signUpBody.localId) {
    return { uid: signUpBody.localId, email, password, displayName };
  }
  if (signUpBody?.error?.message === 'EMAIL_EXISTS') {
    const signInRes = await fetch(`${AUTH_URL}/v1/accounts:signInWithPassword?key=${encodeURIComponent(API_KEY)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    });
    const signInBody = await signInRes.json();
    if (!signInRes.ok || !signInBody.localId) {
      throw new Error(`Auth sign-in failed for ${email}: ${JSON.stringify(signInBody)}`);
    }
    return { uid: signInBody.localId, email, password, displayName };
  }
  throw new Error(`Auth sign-up failed for ${email}: ${JSON.stringify(signUpBody)}`);
}

async function listDocs(colPath) {
  const out = [];
  let page = '';
  do {
    const r = await fetch(`${FS_BASE}/documents/${colPath}?pageSize=300${page ? '&pageToken=' + page : ''}`, { headers: FS_HEADERS });
    if (r.status === 404) return [];
    if (!r.ok) throw new Error(`list ${colPath}: ${r.status} ${await r.text()}`);
    const j = await r.json();
    out.push(...(j.documents || []));
    page = j.nextPageToken || '';
  } while (page);
  return out;
}

async function commitWrites(writes) {
  for (let i = 0; i < writes.length; i += 400) {
    const r = await fetch(`${FS_BASE}/documents:commit`, {
      method: 'POST',
      headers: FS_HEADERS,
      body: JSON.stringify({ writes: writes.slice(i, i + 400) }),
    });
    if (!r.ok) throw new Error(`commit failed: ${r.status} ${await r.text()}`);
  }
}

async function resetDevData() {
  if (!CONFIRM) {
    throw new Error('Refusing --reset without --confirm. Pass --reset --confirm to wipe DEV test data.');
  }
  if (TARGET === 'emulator') {
    const fsClear = await fetch(`${FIRESTORE_URL}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
    if (!fsClear.ok) throw new Error(`Failed clearing Firestore emulator: ${fsClear.status}`);
    const authOrigin = new URL(AUTH_URL).origin;
    const authClear = await fetch(`${authOrigin}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' });
    if (!authClear.ok) throw new Error(`Failed clearing Auth emulator: ${authClear.status}`);
    return;
  }

  // Live DEV: only delete known dev-seeded orgs and dev council docs
  const seedOrgIds = ['devganalon01', 'devganrimon2'];
  const toDelete = [];
  for (const oid of seedOrgIds) {
    for (const sub of ['keys', 'members', 'trips', 'attendance']) {
      const docs = await listDocs(`orgs/${oid}/${sub}`);
      toDelete.push(...docs.map(d => ({ delete: d.name })));
    }
    toDelete.push({ delete: `${DB}/documents/orgs/${oid}` });
  }
  toDelete.push({ delete: `${DB}/documents/councils/devcouncil01` });
  await commitWrites(toDelete);
}

async function seed() {
  if (RESET) {
    await resetDevData();
  }

  const now = Date.now();
  const today = dayOf(now);

  const officer = await ensureAuthUser('kabat.dev@ganim-dev.test', 'DevPass123!', 'קב"ט בדיקה (DEV)');
  const manager = await ensureAuthUser('manager.dev@ganim-dev.test', 'DevPass123!', 'מנהלת בדיקה (DEV)');
  const manager2 = await ensureAuthUser('manager2.dev@ganim-dev.test', 'DevPass123!', 'סגנית בדיקה (DEV)');

  const oid1 = 'devganalon01';
  const oid2 = 'devganrimon2';
  const tk1 = 'devtkalon0000000000000001';
  const mk1 = 'devmkalon0000000000000001';
  const tk2 = 'devtkrimon000000000000002';
  const mk2 = 'devmkrimon000000000000002';
  const nt1 = 'gandevtopic000000000001';
  const nt2 = 'gandevtopic000000000002';

  const writes = [
    // Fake council + officer metadata (DEV-only, separate collection)
    docWrite('councils/devcouncil01', {
      name: 'מועצת דוגמה (DEV)',
      env: 'dev',
      officerUid: officer.uid,
      officerEmail: officer.email,
      daycares: [oid1, oid2],
      updatedAt: now,
    }),

    // Daycare 1 (strictly matches firestore.rules okOrg)
    docWrite(`orgs/${oid1}`, {
      name: 'מעון בדיקות אלון (DEV)',
      phone: '050-0000001',
      ch: '',
      remind: 90,
      groups: [
        { n: 'חצב', a: '2–3' },
        { n: 'רימון', a: '4–5' },
        { n: 'תמר', a: '3–4' },
      ],
      teachers: ['רינה (בדיקה)', 'דנה (בדיקה)', 'יעל (בדיקה)'],
      admins: [manager.uid, officer.uid, manager2.uid],
      nt: nt1,
      createdAt: now - 7 * 86400000,
      u: now,
    }),
    docWrite(`orgs/${oid1}/keys/k`, { tk: tk1, mk: mk1 }),
    docWrite(`orgs/${oid1}/members/${manager.uid}`, { role: 'manager', key: mk1, at: now }),
    docWrite(`orgs/${oid1}/members/${officer.uid}`, { role: 'manager', key: mk1, at: now }),

    // Daily attendance snapshot for Daycare 1 (DEV test fixture)
    docWrite(`orgs/${oid1}/attendance/${today}`, {
      date: today,
      updatedAt: now,
      updatedBy: manager.uid,
      groups: [
        { name: 'חצב', expected: 14, present: 12 },
        { name: 'רימון', expected: 16, present: 15 },
        { name: 'תמר', expected: 12, present: 11 },
      ],
    }),

    // Active on-time trip (strictly matches firestore.rules okTrip)
    docWrite(`orgs/${oid1}/trips/devtripactive01`, {
      by: 'רינה (בדיקה)',
      grp: 'חצב',
      age: '2–3',
      dest: 'פארק הדוגמה (DEV)',
      kids: 12,
      staff: 2,
      start: now - 20 * 60000,
      eta: now + 40 * 60000,
      r: now + 40 * 60000,
      status: 'out',
      back: null,
      at: now - 20 * 60000,
      month: monthOf(now),
      uid: manager.uid,
    }),

    // Active overdue trip (triggers late-return alert state on board)
    docWrite(`orgs/${oid1}/trips/devtriplate0002`, {
      by: 'דנה (בדיקה)',
      grp: 'רימון',
      age: '4–5',
      dest: 'ספריית הבדיקה (DEV)',
      kids: 15,
      staff: 2,
      start: now - 130 * 60000,
      eta: now - 25 * 60000,
      r: now - 25 * 60000,
      status: 'out',
      back: null,
      at: now - 130 * 60000,
      month: monthOf(now),
      uid: manager.uid,
    }),

    // Finished trip in today's history
    docWrite(`orgs/${oid1}/trips/devtripback0003`, {
      by: 'יעל (בדיקה)',
      grp: 'תמר',
      age: '3–4',
      dest: 'גינת השכונה (DEV)',
      kids: 11,
      staff: 2,
      start: now - 200 * 60000,
      eta: now - 140 * 60000,
      r: now - 140 * 60000,
      status: 'back',
      back: 11,
      at: now - 145 * 60000,
      month: monthOf(now),
      uid: manager.uid,
    }),

    // Daycare 2 (for multi-garden council testing)
    docWrite(`orgs/${oid2}`, {
      name: 'מעון בדיקות רימון (DEV)',
      phone: '050-0000002',
      ch: '',
      remind: 120,
      groups: [
        { n: 'שקד', a: '1–2' },
        { n: 'זית', a: '3–4' },
      ],
      teachers: ['מיכל (בדיקה)', 'נועה (בדיקה)'],
      admins: [officer.uid, manager2.uid],
      nt: nt2,
      createdAt: now - 5 * 86400000,
      u: now,
    }),
    docWrite(`orgs/${oid2}/keys/k`, { tk: tk2, mk: mk2 }),
    docWrite(`orgs/${oid2}/members/${officer.uid}`, { role: 'manager', key: mk2, at: now }),
  ];

  await commitWrites(writes);

  const summary = {
    project: PROJECT,
    target: TARGET,
    appUrl: APP_URL,
    council: { id: 'devcouncil01', name: 'מועצת דוגמה (DEV)' },
    accounts: {
      officer: { email: officer.email, password: officer.password, uid: officer.uid },
      manager: { email: manager.email, password: manager.password, uid: manager.uid },
      manager2: { email: manager2.email, password: manager2.password, uid: manager2.uid },
    },
    daycares: [
      {
        oid: oid1,
        name: 'מעון בדיקות אלון (DEV)',
        teacherInviteUrl: `${APP_URL}/#j=${oid1}.${tk1}`,
        managerInviteUrl: `${APP_URL}/#m=${oid1}.${mk1}`,
        notificationTopics: {
          manager: `https://ntfy.sh/${nt1}m`,
          teacherRina: `https://ntfy.sh/${nt1}g${nameKey('רינה (בדיקה)')}`,
          teacherDana: `https://ntfy.sh/${nt1}g${nameKey('דנה (בדיקה)')}`,
        },
        activeTrips: ['devtripactive01', 'devtriplate0002'],
        attendanceDate: today,
      },
      {
        oid: oid2,
        name: 'מעון בדיקות רימון (DEV)',
        teacherInviteUrl: `${APP_URL}/#j=${oid2}.${tk2}`,
        managerInviteUrl: `${APP_URL}/#m=${oid2}.${mk2}`,
        notificationTopics: {
          manager: `https://ntfy.sh/${nt2}m`,
        },
      },
    ],
  };

  if (JSON_OUT) {
    process.stdout.write(JSON.stringify(summary, null, 2) + '\n');
  } else {
    const outPath = path.join(__dirname, '..', '.dev-seed-output.json');
    fs.writeFileSync(outPath, JSON.stringify(summary, null, 2));
    console.log(`Seeded DEV environment (${PROJECT}, target=${TARGET}). Summary saved to .dev-seed-output.json`);
    console.log(`Officer:  ${officer.email} / ${officer.password}`);
    console.log(`Manager:  ${manager.email} / ${manager.password}`);
    console.log(`Teacher invite (Alon):  ${summary.daycares[0].teacherInviteUrl}`);
    console.log(`Manager ntfy topic:     ${summary.daycares[0].notificationTopics.manager}`);
  }
}

seed().catch(err => {
  console.error(err.message || err);
  process.exit(1);
});
