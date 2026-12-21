#!/usr/bin/env node
// Deterministic DEV seed & reset script for ganim (integrated build).
// Seeds fake council, officer (with council logo), manager(s), teacher(s) with personal codes,
// groups, rosters, daily attendance, alert policies (org.alerts), active/overdue trips,
// active trip GPS loc, and isolated ntfy topics (gandev...).
// SAFETY: Hard-blocked from ever running against production (gan-tiyulim-db), production hosts, or prod API key.
//
// Usage:
//   node scripts/seed-dev.js                          # seed local Firebase emulators (default, safe)
//   node scripts/seed-dev.js --reset --confirm        # wipe & re-seed local emulators
//   DEV_FIREBASE_API_KEY=... GOOGLE_TOKEN=... node scripts/seed-dev.js --target=dev --reset --confirm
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

const API_KEY = TARGET === 'emulator' ? 'demo-ganim-dev-emulator-key' : (process.env.DEV_FIREBASE_API_KEY || '').trim();
const FS_TOKEN = TARGET === 'emulator' ? 'owner' : (process.env.GOOGLE_TOKEN || '').trim();

// HARD SAFETY CHECK — impossible to bypass against production (projectId, URL, or API key)
assertNotProduction({
  projectId: PROJECT,
  url: APP_URL,
  firestoreUrl: FIRESTORE_URL,
  authUrl: AUTH_URL,
  apiKey: API_KEY,
  action: RESET ? 'seed-dev --reset' : 'seed-dev',
});

if (TARGET !== 'emulator' && TARGET !== 'dev') {
  console.error(`Invalid --target=${TARGET}. Allowed: emulator, dev`);
  process.exit(1);
}

if (TARGET === 'dev' && !API_KEY) {
  console.error(
    'Missing DEV_FIREBASE_API_KEY environment variable.\n' +
    'For --target=dev, set it to the Firebase Web API key of project eilontomerrest, e.g.:\n' +
    '  export DEV_FIREBASE_API_KEY="<eilontomerrest-web-api-key>"\n' +
    '  export GOOGLE_TOKEN="$(gcloud auth print-access-token)"\n' +
    '  node scripts/seed-dev.js --target=dev --reset --confirm'
  );
  process.exit(1);
}

if (TARGET === 'dev' && !FS_TOKEN) {
  console.error(
    'Missing GOOGLE_TOKEN environment variable.\n' +
    'For --target=dev, set GOOGLE_TOKEN (e.g. from `gcloud auth print-access-token` or Firebase access token).'
  );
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
const grpKey = (g = '') => {
  const s = String(g || '').trim();
  return s ? 'g_' + [...new TextEncoder().encode(s)].map(b => b.toString(16).padStart(2, '0')).join('') : 'g_default';
};
const monthOf = ms => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const dayOf = ms => new Date(ms).toISOString().slice(0, 10);

// Tiny valid 1x1 teal PNG data URI conforming to firestore.rules okLogo()
const DEV_COUNCIL_LOGO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

// Escalation policies conforming to firestore.rules okAlerts() and policies.js
const DEV_ALERT_POLICIES = {
  v: 1,
  attendance: {
    enabled: true,
    at: '09:00',
    steps: [
      { role: 'teacher', after: 0, channels: ['ntfy', 'browser'] },
      { role: 'manager', after: 30, channels: ['ntfy', 'browser'] },
    ],
  },
  stale_gps: {
    enabled: true,
    threshold: 10,
    pingCooldown: 5,
    steps: [
      { role: 'teacher', after: 0, channels: ['ntfy', 'browser'] },
      { role: 'manager', after: 10, channels: ['ntfy', 'browser'] },
      { role: 'officer', after: 20, channels: ['ntfy', 'browser'] },
    ],
  },
  late_return: {
    enabled: true,
    steps: [
      { role: 'teacher', after: 0, channels: ['ntfy', 'browser'] },
      { role: 'manager', after: 15, channels: ['ntfy', 'browser'] },
      { role: 'officer', after: 30, channels: ['ntfy', 'browser'] },
    ],
  },
  fewer_children: {
    enabled: true,
    steps: [
      { role: 'manager', after: 0, channels: ['ntfy', 'browser'] },
      { role: 'officer', after: 5, channels: ['ntfy', 'browser'] },
    ],
  },
};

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

  // Live DEV: only delete known dev-seeded orgs and lookup docs
  const seedOrgIds = ['devganalon01', 'devganrimon2'];
  const toDelete = [];
  for (const oid of seedOrgIds) {
    for (const sub of ['keys', 'members', 'trips', 'locs', 'rosters', 'attendance', 'pings']) {
      const docs = await listDocs(`orgs/${oid}/${sub}`);
      toDelete.push(...docs.map(d => ({ delete: d.name })));
    }
    toDelete.push({ delete: `${DB}/documents/orgs/${oid}` });
  }
  for (const c of ['devmkalon001', 'devmkrimon02']) {
    toDelete.push({ delete: `${DB}/documents/codes/${c}` });
  }
  for (const tc of ['devrina1', 'devdana2', 'devyael3', 'devmich4', 'devnoa05', 'devtali6']) {
    toDelete.push({ delete: `${DB}/documents/tcodes/${tc}` });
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
  const mk1 = 'devmkalon001';
  const vk1 = 'devvkalon0000000000000001';
  const tk2 = 'devtkrimon000000000000002';
  const mk2 = 'devmkrimon02';
  const vk2 = 'devvkrimon000000000000002';
  const nt1 = 'gandevtopic000000000001';
  const nt2 = 'gandevtopic000000000002';

  const pc1 = {
    devrina1: 'רינה (בדיקה)',
    devdana2: 'דנה (בדיקה)',
    devyael3: 'יעל (בדיקה)',
  };
  const pc2 = {
    devmich4: 'מיכל (בדיקה)',
    devnoa05: 'נועה (בדיקה)',
    devtali6: 'טלי (בדיקה)',
  };

  const gidHatzav = grpKey('חצב');
  const gidRimon = grpKey('רימון');
  const gidTamar = grpKey('תמר');
  const gidShaked = grpKey('שקד');
  const gidZayit = grpKey('זית');
  const gidDekel = grpKey('דקל');

  const writes = [
    // Officer council profile with council logo (conforms to firestore.rules /officers/{uid})
    docWrite(`officers/${officer.uid}`, {
      logo: DEV_COUNCIL_LOGO,
      u: now,
    }),

    // Fake council summary doc (DEV metadata)
    docWrite('councils/devcouncil01', {
      name: 'מועצת דוגמה (DEV)',
      env: 'dev',
      officerUid: officer.uid,
      officerEmail: officer.email,
      daycares: [oid1, oid2],
      updatedAt: now,
    }),

    // Daycare 1 (conforms to firestore.rules okOrg, with owner, viewers, logo, and alerts)
    docWrite(`orgs/${oid1}`, {
      name: 'מעון בדיקות אלון (DEV)',
      phone: '050-0000001',
      emergency: '050-0000911',
      mph: '050-0000010',
      ch: '',
      remind: 90,
      groups: [
        { n: 'חצב', a: '2–3' },
        { n: 'רימון', a: '4–5' },
        { n: 'תמר', a: '3–4' },
      ],
      teachers: ['רינה (בדיקה)', 'דנה (בדיקה)', 'יעל (בדיקה)'],
      admins: [officer.uid, manager.uid, manager2.uid],
      viewers: [officer.uid],
      owner: officer.uid,
      logo: DEV_COUNCIL_LOGO,
      alerts: DEV_ALERT_POLICIES,
      nt: nt1,
      createdAt: now - 7 * 86400000,
      u: now,
    }),
    docWrite(`orgs/${oid1}/keys/k`, { tk: tk1, mk: mk1, vk: vk1, pc: pc1 }),
    docWrite(`codes/${mk1}`, { oid: oid1 }),
    ...Object.entries(pc1).map(([c, n]) => docWrite(`tcodes/${c}`, { oid: oid1, n })),
    docWrite(`orgs/${oid1}/members/${manager.uid}`, { role: 'manager', key: mk1, at: now }),
    docWrite(`orgs/${oid1}/members/${officer.uid}`, { role: 'viewer', key: vk1, at: now }),

    // Per-group children rosters (conforms to firestore.rules okRoster and app.js attStats)
    docWrite(`orgs/${oid1}/rosters/${gidHatzav}`, {
      grp: 'חצב',
      kids: [
        { id: 'kdev01', n: 'ילד דמה 1' },
        { id: 'kdev02', n: 'ילד דמה 2' },
        { id: 'kdev03', n: 'ילד דמה 3' },
        { id: 'kdev04', n: 'ילד דמה 4' },
      ],
      at: now - 3600000,
      by: 'מנהלת בדיקה (DEV)',
      uid: manager.uid,
    }),
    docWrite(`orgs/${oid1}/rosters/${gidRimon}`, {
      grp: 'רימון',
      kids: [
        { id: 'kdev05', n: 'ילד דמה 5' },
        { id: 'kdev06', n: 'ילד דמה 6' },
        { id: 'kdev07', n: 'ילד דמה 7' },
        { id: 'kdev08', n: 'ילד דמה 8' },
      ],
      at: now - 3600000,
      by: 'מנהלת בדיקה (DEV)',
      uid: manager.uid,
    }),
    docWrite(`orgs/${oid1}/rosters/${gidTamar}`, {
      grp: 'תמר',
      kids: [
        { id: 'kdev09', n: 'ילד דמה 9' },
        { id: 'kdev10', n: 'ילד דמה 10' },
        { id: 'kdev11', n: 'ילד דמה 11' },
      ],
      at: now - 3600000,
      by: 'מנהלת בדיקה (DEV)',
      uid: manager.uid,
    }),

    // Daily attendance per group (conforms to firestore.rules okAttendance and app.js attStats)
    docWrite(`orgs/${oid1}/attendance/${today}_${gidHatzav}`, {
      day: today,
      grp: 'חצב',
      marks: { kdev01: 'in', kdev02: 'in', kdev03: 'in', kdev04: 'out' },
      present: 3,
      absent: 1,
      total: 4,
      done: true,
      by: 'רינה (בדיקה)',
      at: now - 1800000,
      uid: manager.uid,
    }),
    docWrite(`orgs/${oid1}/attendance/${today}_${gidRimon}`, {
      day: today,
      grp: 'רימון',
      marks: { kdev05: 'in', kdev06: 'in' },
      present: 2,
      absent: 0,
      total: 4,
      done: false,
      by: 'דנה (בדיקה)',
      at: now - 1200000,
      uid: manager.uid,
    }),

    // Active on-time trip (conforms to firestore.rules okTrip)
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

    // Live GPS location for active trip devtripactive01 (conforms to firestore.rules okLoc)
    docWrite(`orgs/${oid1}/locs/devtripactive01`, {
      lat: 32.0853,
      lng: 34.7818,
      acc: 12,
      at: now - 30 * 1000,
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

    // Daycare 2 (for multi-garden council & 3-teacher QA testing)
    docWrite(`orgs/${oid2}`, {
      name: 'מעון בדיקות רימון (DEV)',
      phone: '050-0000002',
      emergency: '050-0000911',
      mph: '050-0000020',
      ch: '',
      remind: 120,
      groups: [
        { n: 'שקד', a: '1–2' },
        { n: 'זית', a: '3–4' },
        { n: 'דקל', a: '4–5' },
      ],
      teachers: ['מיכל (בדיקה)', 'נועה (בדיקה)', 'טלי (בדיקה)'],
      admins: [officer.uid, manager2.uid],
      viewers: [officer.uid],
      owner: officer.uid,
      logo: DEV_COUNCIL_LOGO,
      alerts: DEV_ALERT_POLICIES,
      nt: nt2,
      createdAt: now - 5 * 86400000,
      u: now,
    }),
    docWrite(`orgs/${oid2}/keys/k`, { tk: tk2, mk: mk2, vk: vk2, pc: pc2 }),
    docWrite(`codes/${mk2}`, { oid: oid2 }),
    ...Object.entries(pc2).map(([c, n]) => docWrite(`tcodes/${c}`, { oid: oid2, n })),
    docWrite(`orgs/${oid2}/members/${manager2.uid}`, { role: 'manager', key: mk2, at: now }),
    docWrite(`orgs/${oid2}/members/${officer.uid}`, { role: 'viewer', key: vk2, at: now }),

    // Daycare 2 rosters & attendance
    docWrite(`orgs/${oid2}/rosters/${gidShaked}`, {
      grp: 'שקד',
      kids: [
        { id: 'kdev21', n: 'ילד רימון 1' },
        { id: 'kdev22', n: 'ילד רימון 2' },
        { id: 'kdev23', n: 'ילד רימון 3' },
        { id: 'kdev24', n: 'ילד רימון 4' },
      ],
      at: now - 3600000,
      by: 'סגנית בדיקה (DEV)',
      uid: manager2.uid,
    }),
    docWrite(`orgs/${oid2}/rosters/${gidZayit}`, {
      grp: 'זית',
      kids: [
        { id: 'kdev25', n: 'ילד רימון 5' },
        { id: 'kdev26', n: 'ילד רימון 6' },
        { id: 'kdev27', n: 'ילד רימון 7' },
        { id: 'kdev28', n: 'ילד רימון 8' },
      ],
      at: now - 3600000,
      by: 'סגנית בדיקה (DEV)',
      uid: manager2.uid,
    }),
    docWrite(`orgs/${oid2}/rosters/${gidDekel}`, {
      grp: 'דקל',
      kids: [
        { id: 'kdev29', n: 'ילד רימון 9' },
        { id: 'kdev30', n: 'ילד רימון 10' },
        { id: 'kdev31', n: 'ילד רימון 11' },
      ],
      at: now - 3600000,
      by: 'סגנית בדיקה (DEV)',
      uid: manager2.uid,
    }),
    docWrite(`orgs/${oid2}/attendance/${today}_${gidShaked}`, {
      day: today,
      grp: 'שקד',
      marks: { kdev21: 'in', kdev22: 'in', kdev23: 'in', kdev24: 'in' },
      present: 4,
      absent: 0,
      total: 4,
      done: true,
      by: 'מיכל (בדיקה)',
      at: now - 1500000,
      uid: manager2.uid,
    }),
  ];

  await commitWrites(writes);

  const summary = {
    project: PROJECT,
    target: TARGET,
    appUrl: APP_URL,
    council: { id: 'devcouncil01', name: 'מועצת דוגמה (DEV)', hasLogo: true },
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
        viewerInviteUrl: `${APP_URL}/#v=${oid1}.${vk1}`,
        managerCode: mk1,
        teacherCodes: pc1,
        alertPolicies: Object.keys(DEV_ALERT_POLICIES).filter(k => k !== 'v'),
        rosters: [gidHatzav, gidRimon, gidTamar],
        attendanceDocs: [`${today}_${gidHatzav}`, `${today}_${gidRimon}`],
        activeTrips: ['devtripactive01', 'devtriplate0002'],
        activeTripLocs: ['devtripactive01'],
        notificationTopics: {
          manager: `https://ntfy.sh/${nt1}m`,
          officer: `https://ntfy.sh/${nt1}o`,
          teacherRina: `https://ntfy.sh/${nt1}g${nameKey('רינה (בדיקה)')}`,
          teacherDana: `https://ntfy.sh/${nt1}g${nameKey('דנה (בדיקה)')}`,
        },
      },
      {
        oid: oid2,
        name: 'מעון בדיקות רימון (DEV)',
        teacherInviteUrl: `${APP_URL}/#j=${oid2}.${tk2}`,
        managerInviteUrl: `${APP_URL}/#m=${oid2}.${mk2}`,
        viewerInviteUrl: `${APP_URL}/#v=${oid2}.${vk2}`,
        managerCode: mk2,
        teacherCodes: pc2,
        alertPolicies: Object.keys(DEV_ALERT_POLICIES).filter(k => k !== 'v'),
        rosters: [gidShaked, gidZayit, gidDekel],
        attendanceDocs: [`${today}_${gidShaked}`],
        notificationTopics: {
          manager: `https://ntfy.sh/${nt2}m`,
          officer: `https://ntfy.sh/${nt2}o`,
          teacherMichal: `https://ntfy.sh/${nt2}g${nameKey('מיכל (בדיקה)')}`,
          teacherNoa: `https://ntfy.sh/${nt2}g${nameKey('נועה (בדיקה)')}`,
          teacherTali: `https://ntfy.sh/${nt2}g${nameKey('טלי (בדיקה)')}`,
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
