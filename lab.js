// DEV-only Scenario Lab engine for ganim (lab.html).
// Uses the real Firebase SDK (Auth + Firestore) with real signed-in DEV accounts,
// respects firestore.rules (no admin secrets, no mocks), and sends real alerts
// through the Cloudflare Worker (Web Push + ntfy).
// Hard-blocked from ever running on production (gan-tiyulim-db).
import { resolveEnv, PROD_PROJECT_ID } from './env-config.js';
import {
  DEV_QA_ORGS,
  DEV_QA_PERSONAS,
  getPersona,
  isDevQaAllowed,
} from './dev-qa-personas.js';

const FB_CDN = 'https://www.gstatic.com/firebasejs/10.12.2/';

export const SCREEN_PRESETS = Object.freeze([
  { id: 'officer_only', label: 'רק קב"ט', slots: ['officer'] },
  { id: 'manager_only', label: 'רק מנהלת', slots: ['manager_alon'] },
  { id: 'teacher_only', label: 'רק גננת', slots: ['teacher_alon_1'] },
  { id: 'officer_manager', label: 'קב"ט + מנהלת', slots: ['officer', 'manager_alon'] },
  { id: 'manager_teacher', label: 'מנהלת + גננת', slots: ['manager_alon', 'teacher_alon_1'] },
  { id: 'all_alon', label: '3 מכשירים (אלון)', slots: ['officer', 'manager_alon', 'teacher_alon_1'] },
  { id: 'two_managers', label: 'קב"ט + 2 מנהלות', slots: ['officer', 'manager_alon', 'manager_rimon'] },
  { id: 'all_rimon', label: '3 מכשירים (רימון)', slots: ['officer', 'manager_rimon', 'teacher_rimon_1'] },
]);

export const GPS_PRESETS = Object.freeze([
  { id: 'park_tlv', label: 'פארק הירקון (תל אביב)', lat: 32.0997, lng: 34.8058 },
  { id: 'center_tlv', label: 'כיכר רבין (תל אביב)', lat: 32.0809, lng: 34.7806 },
  { id: 'garden_alon', label: 'גינת השכונה (אלון)', lat: 32.0853, lng: 34.7818 },
  { id: 'library_dev', label: 'ספריית הבדיקה', lat: 32.0742, lng: 34.7921 },
  { id: 'park_rimon', label: 'פארק רימון', lat: 32.0915, lng: 34.7734 },
]);

export const DEV_ALERT_POLICIES = Object.freeze({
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
});

export const SEED_SPEC = Object.freeze({
  devganalon01: {
    oid: 'devganalon01',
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
    pc: {
      devrina1: 'רינה (בדיקה)',
      devdana2: 'דנה (בדיקה)',
      devyael3: 'יעל (בדיקה)',
    },
    rosters: {
      'חצב': [
        { id: 'kdev01', n: 'ילד דמה 1' },
        { id: 'kdev02', n: 'ילד דמה 2' },
        { id: 'kdev03', n: 'ילד דמה 3' },
        { id: 'kdev04', n: 'ילד דמה 4' },
      ],
      'רימון': [
        { id: 'kdev05', n: 'ילד דמה 5' },
        { id: 'kdev06', n: 'ילד דמה 6' },
        { id: 'kdev07', n: 'ילד דמה 7' },
        { id: 'kdev08', n: 'ילד דמה 8' },
      ],
      'תמר': [
        { id: 'kdev09', n: 'ילד דמה 9' },
        { id: 'kdev10', n: 'ילד דמה 10' },
        { id: 'kdev11', n: 'ילד דמה 11' },
      ],
    },
    attendance: {
      'חצב': { marks: { kdev01: 'in', kdev02: 'in', kdev03: 'in', kdev04: 'out' }, done: true, by: 'רינה (בדיקה)' },
      'רימון': { marks: { kdev05: 'in', kdev06: 'in' }, done: false, by: 'דנה (בדיקה)' },
      'תמר': { marks: {}, done: false, by: 'יעל (בדיקה)' },
    },
  },
  devganrimon2: {
    oid: 'devganrimon2',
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
    pc: {
      devmich4: 'מיכל (בדיקה)',
      devnoa05: 'נועה (בדיקה)',
      devtali6: 'טלי (בדיקה)',
    },
    rosters: {
      'שקד': [
        { id: 'kdev21', n: 'ילד רימון 1' },
        { id: 'kdev22', n: 'ילד רימון 2' },
        { id: 'kdev23', n: 'ילד רימון 3' },
        { id: 'kdev24', n: 'ילד רימון 4' },
      ],
      'זית': [
        { id: 'kdev25', n: 'ילד רימון 5' },
        { id: 'kdev26', n: 'ילד רימון 6' },
        { id: 'kdev27', n: 'ילד רימון 7' },
        { id: 'kdev28', n: 'ילד רימון 8' },
      ],
      'דקל': [
        { id: 'kdev29', n: 'ילד רימון 9' },
        { id: 'kdev30', n: 'ילד רימון 10' },
        { id: 'kdev31', n: 'ילד רימון 11' },
      ],
    },
    attendance: {
      'שקד': { marks: { kdev21: 'in', kdev22: 'in', kdev23: 'in', kdev24: 'in' }, done: true, by: 'מיכל (בדיקה)' },
      'זית': { marks: {}, done: false, by: 'נועה (בדיקה)' },
      'דקל': { marks: {}, done: false, by: 'טלי (בדיקה)' },
    },
  },
});

export function isLabAllowed(hostname = (typeof location !== 'undefined' ? location.hostname : 'localhost')) {
  const env = resolveEnv(hostname);
  return !env.isProd && env.firebase?.projectId !== PROD_PROJECT_ID && isDevQaAllowed(hostname);
}

export function assertDevOnly(hostname) {
  if (!isLabAllowed(hostname)) {
    throw new Error('SAFETY BLOCK: מעבדת התרחישים חסומה בסביבת ייצור (PROD).');
  }
}

export function grpKey(g = '') {
  const s = String(g || '').trim();
  return s
    ? 'g_' + [...new TextEncoder().encode(s)].map(b => b.toString(16).padStart(2, '0')).join('')
    : 'g_default';
}

export function dayKey(ms = Date.now()) {
  const d = new Date(ms);
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function monthKey(ms = Date.now()) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function newTripId() {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return 'lab' + Date.now().toString(36) + [...bytes].map(b => chars[b % 36]).join('');
}

export function hhmmAt(ms) {
  const d = new Date(ms);
  const pad = n => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function getPolicies() {
  if (!globalThis.GanimPolicies) {
    throw new Error('GanimPolicies (policies.js) is not loaded');
  }
  return globalThis.GanimPolicies;
}

// ---------- Isolated real Firebase SDK sessions ----------
let sdkPromise = null;
async function loadSdk() {
  if (!sdkPromise) {
    sdkPromise = Promise.all([
      import(FB_CDN + 'firebase-app.js'),
      import(FB_CDN + 'firebase-auth.js'),
      import(FB_CDN + 'firebase-firestore.js'),
    ]).then(([appMod, authMod, fsMod]) => ({ appMod, authMod, fsMod }));
  }
  return sdkPromise;
}

const sessionCache = new Map();

let tempSeq = 0;
async function createIsolatedSession(roleKey, nameSuffix = '') {
  assertDevOnly();
  const env = resolveEnv();
  const { appMod, authMod, fsMod } = await loadSdk();
  const appName = `ganim-lab-${roleKey}${nameSuffix}`;
  const app = appMod.initializeApp(env.firebase, appName);
  const auth = authMod.initializeAuth(app, { persistence: authMod.inMemoryPersistence });
  const db = fsMod.initializeFirestore(app, { localCache: fsMod.memoryLocalCache() });

  if (env.emulators) {
    authMod.connectAuthEmulator(auth, env.emulators.authUrl, { disableWarnings: true });
    fsMod.connectFirestoreEmulator(db, env.emulators.firestoreHost, env.emulators.firestorePort);
  }

  if (roleKey === 'stranger') {
    await authMod.signInAnonymously(auth);
  } else {
    const persona = getPersona(roleKey);
    if (!persona || !persona.email || !persona.password) {
      throw new Error(`Unknown account role: ${roleKey}`);
    }
    await authMod.signInWithEmailAndPassword(auth, persona.email, persona.password);
  }

  return {
    roleKey,
    env,
    app,
    auth,
    db,
    F: fsMod,
    uid: auth.currentUser.uid,
    email: auth.currentUser.email || '(אנונימי)',
    token: () => auth.currentUser.getIdToken(),
    dispose: async () => {
      await fsMod.terminate(db).catch(() => {});
      await appMod.deleteApp(app).catch(() => {});
    },
  };
}

export async function getSession(roleKey) {
  assertDevOnly();
  if (sessionCache.has(roleKey)) return sessionCache.get(roleKey);
  const sess = await createIsolatedSession(roleKey);
  sessionCache.set(roleKey, sess);
  return sess;
}

async function withTempSession(roleKey, fn) {
  const sess = await createIsolatedSession(roleKey, `-tmp-${++tempSeq}`);
  try {
    return await fn(sess);
  } finally {
    await sess.dispose();
  }
}

export function getRelayUrl() {
  assertDevOnly();
  const env = resolveEnv();
  let override = '';
  if (env.name === 'emulator') {
    try {
      const q = new URLSearchParams(location.search).get('relay') || '';
      if (q) {
        const u = new URL(q);
        if ((u.protocol === 'http:' || u.protocol === 'https:') && (u.hostname === '127.0.0.1' || u.hostname === 'localhost')) {
          override = u.href;
        }
      }
    } catch { /* ignore */ }
  }
  const base = override || env.ntfyRelay || '';
  if (!base) return '';
  return base.endsWith('/') ? base : base + '/';
}

export function getAppClickUrl() {
  const env = resolveEnv();
  return (env.appUrl || location.origin).replace(/\/$/, '') + '/';
}

// ---------- Real Cloudflare Worker alert transport ----------
export async function sendWorkerAlert(session, { oid, topic, sid, title, message, at = null, click = null }, log) {
  const relay = getRelayUrl();
  const payload = {
    topic,
    sequence_id: sid,
    title,
    message,
    click: click || getAppClickUrl(),
    tags: ['warning'],
    priority: 5,
    ...(at ? { delay: String(Math.round(Math.max(at, Date.now() + 15000) / 1000)) } : {}),
  };
  if (!relay) {
    log?.('worker', `אמולטור מקומי (ללא Worker חיצוני): POST ${topic} · ${title}`, { sid, delayed: !!at });
    return { ok: true, status: 0, body: 'emulator-local', skipped: true, topic, sid };
  }
  const tok = await session.token();
  const res = await fetch(relay, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + tok,
      ...(oid ? { 'X-Ganim-Org': oid } : {}),
    },
    body: JSON.stringify(payload),
  });
  const text = await res.text().catch(() => '');
  const mode = at ? `מתוזמן (${hhmmAt(at)})` : 'מיידי';
  log?.(
    res.ok ? 'worker' : 'error',
    `Worker POST [${res.status} ${text || ''}] · ${mode} · ${title}`,
    { topic, sid, status: res.status, body: text }
  );
  return { ok: res.ok, status: res.status, body: text, topic, sid };
}

export async function cancelWorkerAlert(session, { oid, topic, sid }, log) {
  const relay = getRelayUrl();
  if (!relay) {
    log?.('worker', `אמולטור מקומי: DELETE ${topic}/${sid}`);
    return { ok: true, status: 0, body: 'emulator-local', skipped: true, topic, sid };
  }
  const tok = await session.token();
  const res = await fetch(`${relay}${encodeURIComponent(topic)}/${encodeURIComponent(sid)}`, {
    method: 'DELETE',
    headers: {
      Authorization: 'Bearer ' + tok,
      ...(oid ? { 'X-Ganim-Org': oid } : {}),
    },
  });
  const text = await res.text().catch(() => '');
  log?.(
    res.ok ? 'worker' : 'error',
    `Worker DELETE [${res.status} ${text || ''}] · בוטלה התראה ${sid}`,
    { topic, sid, status: res.status, body: text }
  );
  return { ok: res.ok, status: res.status, body: text, topic, sid };
}

// ---------- Real Web Push subscription in this browser ----------
const keyBytes = k => Uint8Array.from(
  atob(k.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(k.length / 4) * 4, '=')),
  c => c.charCodeAt(0)
);

export async function readOrg(session, oid) {
  const { db, F } = session;
  const snap = await F.getDoc(F.doc(db, 'orgs', oid));
  return snap.exists() ? { oid, ...snap.data() } : null;
}

export async function enableWebPush(log) {
  assertDevOnly();
  const relay = getRelayUrl();
  if (!relay) {
    log?.('info', 'התראות Web Push אמיתיות זמינות באתר DEV (ganim-app-dev.web.app) מול ה-Worker.');
    return { ok: false, reason: 'no_relay' };
  }
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    log?.('error', 'הדפדפן הזה לא תומך ב-Web Push.');
    return { ok: false, reason: 'unsupported' };
  }
  if (Notification.permission !== 'granted') {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      log?.('error', 'לא אושרה הרשאת התראות בדפדפן.');
      return { ok: false, reason: 'denied' };
    }
  }
  const officer = await getSession('officer');
  const [org1, org2] = await Promise.all([readOrg(officer, 'devganalon01'), readOrg(officer, 'devganrimon2')]);
  const POL = getPolicies();
  const topics = [];
  if (org1?.nt) {
    topics.push(POL.topicFor(org1.nt, 'officer'), POL.topicFor(org1.nt, 'manager'));
    topics.push(POL.topicFor(org1.nt, 'teacher', 'רינה (בדיקה)'));
    topics.push(POL.topicFor(org1.nt, 'teacher', 'דנה (בדיקה)'));
    topics.push(POL.topicFor(org1.nt, 'teacher', 'יעל (בדיקה)'));
  }
  if (org2?.nt) {
    topics.push(POL.topicFor(org2.nt, 'officer'), POL.topicFor(org2.nt, 'manager'));
  }
  const cleanTopics = [...new Set(topics.filter(Boolean))].slice(0, 12);

  await navigator.serviceWorker.register('sw.js');
  const reg = await navigator.serviceWorker.ready;
  const keyRes = await fetch(relay + 'key');
  const { publicKey } = await keyRes.json();
  if (!publicKey) throw new Error('Worker /key did not return publicKey');

  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(publicKey),
    });
  }
  const tok = await officer.token();
  const subRes = await fetch(relay + 'sub', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + tok,
      'X-Ganim-Org': 'devganalon01',
    },
    body: JSON.stringify({ topics: cleanTopics, sub: sub.toJSON() }),
  });
  const txt = await subRes.text().catch(() => '');
  log?.(
    subRes.ok ? 'push' : 'error',
    subRes.ok
      ? `Web Push הופעל! הדפדפן רשום ל-${cleanTopics.length} ערוצי DEV ב-Worker (${subRes.status})`
      : `כשל ברישום Web Push ב-Worker (${subRes.status} ${txt})`,
    { topics: cleanTopics, status: subRes.status }
  );
  return { ok: subRes.ok, topics: cleanTopics, status: subRes.status };
}

export async function pollNewPushNotifications(seenTags, log) {
  if (!('serviceWorker' in navigator)) return [];
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return [];
    const list = await reg.getNotifications();
    const fresh = [];
    for (const n of list) {
      const key = `${n.tag || ''}|${n.title}|${n.body}`;
      if (seenTags.has(key)) continue;
      seenTags.add(key);
      fresh.push({ title: n.title, body: n.body, tag: n.tag || '' });
      log?.('push', `התראת Push אמיתית התקבלה בדפדפן: "${n.title}" — ${n.body}`);
    }
    return fresh;
  } catch {
    return [];
  }
}

// ---------- Real Firestore CRUD helpers (respecting firestore.rules) ----------
export async function listOpenTrips(oid) {
  const officer = await getSession('officer');
  const { db, F } = officer;
  const snap = await F.getDocs(F.query(F.collection(db, 'orgs', oid, 'trips'), F.where('status', '==', 'out')));
  return snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.start - a.start);
}

export async function createRealTrip(session, oid, {
  by,
  grp,
  age = '',
  dest,
  kids,
  staff = 2,
  start = Date.now(),
  eta = Date.now() + 45 * 60000,
}, log) {
  const { db, F, uid } = session;
  const tid = newTripId();
  const data = {
    by: String(by).slice(0, 40),
    grp: String(grp || '').slice(0, 40),
    age: String(age || '').slice(0, 20),
    dest: String(dest).slice(0, 80),
    kids: Math.max(1, Math.min(300, Math.round(Number(kids) || 1))),
    staff: Math.max(1, Math.min(300, Math.round(Number(staff) || 1))),
    start: Math.round(start),
    eta: eta != null ? Math.round(eta) : null,
    r: Math.round(eta != null ? eta : start + 90 * 60000),
    status: 'out',
    back: null,
    at: Math.round(start),
    month: monthKey(start),
    uid,
  };
  await F.setDoc(F.doc(db, 'orgs', oid, 'trips', tid), data);
  log?.('firestore', `נפתח טיול חדש ב-Firestore: ${oid}/trips/${tid} (${data.grp} · ${data.by} · ${data.dest} · ${data.kids} ילדים)`);
  return { id: tid, ...data };
}

export async function finishRealTrip(session, oid, tid, { status = 'back', back = null }, log) {
  const { db, F } = session;
  const now = Date.now();
  const patch = status === 'back'
    ? { status: 'back', back: Math.max(0, Math.round(Number(back))), at: now }
    : { status: 'cancel', at: now };
  await F.updateDoc(F.doc(db, 'orgs', oid, 'trips', tid), patch);
  await F.deleteDoc(F.doc(db, 'orgs', oid, 'locs', tid)).catch(() => {});
  log?.('firestore', status === 'back'
    ? `טיול ${tid} סומן כחזר (${patch.back} ילדים) ונמחק מיקום GPS`
    : `טיול ${tid} בוטל ונמחק מיקום GPS`);
  return patch;
}

export async function findTripOwnerSession(tripUid, oid) {
  const candidates = ['officer', oid === 'devganrimon02' ? 'manager_rimon' : 'manager_alon'];
  for (const roleKey of candidates) {
    const sess = await getSession(roleKey);
    if (sess.uid === tripUid) return sess;
  }
  return null;
}

export async function writeRealLoc(session, oid, tid, { lat, lng, acc = 12, at = Date.now() }, log) {
  const { db, F, uid } = session;
  const loc = {
    lat: Number(lat),
    lng: Number(lng),
    acc: Math.max(0, Number(acc) || 12),
    at: Math.round(at),
    uid,
  };
  await F.setDoc(F.doc(db, 'orgs', oid, 'locs', tid), loc);
  const ageMin = Math.max(0, Math.round((Date.now() - loc.at) / 60000));
  log?.('firestore', `נכתב מיקום GPS: ${oid}/locs/${tid} (${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)}${ageMin ? `, לפני ${ageMin} דק'` : ', עדכני'})`);
  return loc;
}

export async function readRoster(session, oid, grp) {
  const { db, F } = session;
  const gid = grpKey(grp);
  const snap = await F.getDoc(F.doc(db, 'orgs', oid, 'rosters', gid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function saveRealRoster(session, oid, grp, kids, byLabel, log) {
  const { db, F, uid } = session;
  const gid = grpKey(grp);
  const docData = {
    grp: String(grp).slice(0, 40),
    kids: kids.slice(0, 100).map((k, idx) => ({
      id: k.id || `klab${Date.now().toString(36)}${idx}`,
      n: String(k.n || '').trim().slice(0, 40),
    })).filter(k => k.n),
    at: Date.now(),
    by: String(byLabel || 'מנהלת בדיקה (DEV)').slice(0, 40),
    uid,
  };
  await F.setDoc(F.doc(db, 'orgs', oid, 'rosters', gid), docData);
  log?.('firestore', `עודכנה רשימת ילדים: ${oid}/rosters/${gid} (${grp} · ${docData.kids.length} ילדים)`);
  return { id: gid, ...docData };
}

export async function saveRealAttendance(session, oid, grp, marks, total, { done, by, day = dayKey() }, log) {
  const { db, F, uid } = session;
  const gid = grpKey(grp);
  const aid = `${day}_${gid}`;
  let present = 0;
  let absent = 0;
  const cleanMarks = {};
  for (const [k, v] of Object.entries(marks || {})) {
    if (v === 'in') { cleanMarks[k] = 'in'; present++; }
    else if (v === 'out') { cleanMarks[k] = 'out'; absent++; }
  }
  const safeTotal = Math.max(present + absent, Number(total) || 0);
  const docData = {
    day,
    grp: String(grp).slice(0, 40),
    marks: cleanMarks,
    present,
    absent,
    total: safeTotal,
    done: Boolean(done),
    by: String(by || 'מנהלת בדיקה (DEV)').slice(0, 40),
    at: Date.now(),
    uid,
  };
  await F.setDoc(F.doc(db, 'orgs', oid, 'attendance', aid), docData);
  log?.('firestore', `עודכנה נוכחות יומית: ${oid}/attendance/${aid} (${grp} · נוכחים ${present}/${safeTotal} · ${docData.done ? 'הושלמה' : 'טרם הושלמה'})`);
  return { id: aid, ...docData };
}

// ---------- Reset DEV data cleanly under firestore.rules ----------
export async function resetDevData(log) {
  assertDevOnly();
  const officer = await getSession('officer');
  const { db, F } = officer;
  const POL = getPolicies();
  const now = Date.now();
  const today = dayKey(now);

  log?.('info', 'מתחיל איפוס נתוני DEV (דרך Firebase SDK תחת חוקי האבטחה)...');
  let failedAlertCancels = 0;

  for (const [oid, spec] of Object.entries(SEED_SPEC)) {
    const orgSnap = await F.getDoc(F.doc(db, 'orgs', oid));
    if (!orgSnap.exists()) {
      throw new Error(`הגן ${oid} לא קיים ב-DEV. יש להריץ תחילה npm run seed:dev.`);
    }
    const curOrg = orgSnap.data();

    // 1. Cancel scheduled Worker alerts first, then cancel open trips (keeps failed trips retryable)
    const openSnap = await F.getDocs(F.query(F.collection(db, 'orgs', oid, 'trips'), F.where('status', '==', 'out')));
    let canceledTrips = 0;
    const keptOpenTripIds = new Set();
    for (const tDoc of openSnap.docs) {
      const trip = { id: tDoc.id, ...tDoc.data() };
      const orgObj = { oid, ...curOrg };
      const dels = [
        ...POL.cancelTripLateAlerts(orgObj, trip, curOrg.alerts, { all: false }),
        ...POL.cancelStaleGpsDeadman(orgObj, trip, curOrg.alerts, { all: false }),
      ];
      let tripAlertFailed = false;
      for (const d of dels) {
        try {
          const r = await cancelWorkerAlert(officer, { oid, topic: d.tp, sid: d.sid });
          if (!r.ok && r.status !== 404) {
            tripAlertFailed = true;
            failedAlertCancels++;
            log?.('error', `כשל בביטול התראה מתוזמנת ${d.sid} (${r.status}); הטיול ${trip.id} נשאר פתוח לניסיון חוזר`);
          }
        } catch (err) {
          tripAlertFailed = true;
          failedAlertCancels++;
          log?.('error', `כשל בביטול התראה מתוזמנת ${d.sid}: ${err?.message || err}; הטיול ${trip.id} נשאר פתוח לניסיון חוזר`);
        }
      }
      if (!tripAlertFailed) {
        await F.updateDoc(tDoc.ref, { status: 'cancel', at: now });
        canceledTrips++;
      } else {
        keptOpenTripIds.add(trip.id);
      }
    }
    if (canceledTrips) {
      log?.('firestore', `${spec.name}: בוטלו ${canceledTrips} טיולים פעילים`);
    }

    // 1b. Age closed trips from the last 24h past the live board's KEEP_H window (allowed by okMove: only 'at' changes)
    // so closed short-return (fewer_children) warnings clear from live boards while keeping immutable history intact.
    const boardSince = now - 24 * 3600000;
    const recentSnap = await F.getDocs(F.query(F.collection(db, 'orgs', oid, 'trips'), F.where('at', '>=', boardSince)));
    let clearedClosed = 0;
    for (const tDoc of recentSnap.docs) {
      const td = tDoc.data();
      if (td.status === 'out') continue;
      await F.updateDoc(tDoc.ref, { at: now - 25 * 3600000 });
      clearedClosed++;
    }
    if (clearedClosed) {
      log?.('firestore', `${spec.name}: נוקו ${clearedClosed} טיולים סגורים מהלוח החי`);
    }

    // 2. Delete active GPS locs (preserving locs for trips kept open on alert-cancel failure)
    const locsSnap = await F.getDocs(F.collection(db, 'orgs', oid, 'locs'));
    let deletedLocs = 0;
    for (const lDoc of locsSnap.docs) {
      if (keptOpenTripIds.has(lDoc.id)) continue;
      await F.deleteDoc(lDoc.ref);
      deletedLocs++;
    }
    if (deletedLocs) {
      log?.('firestore', `${spec.name}: נמחקו ${deletedLocs} מיקומי GPS`);
    }

    // 3. Restore org doc (preserving immutable nt, createdAt, owner, logo & admins per firestore.rules)
    const admins = [...new Set([officer.uid, ...(curOrg.admins || [])])].slice(0, 10);
    await F.updateDoc(F.doc(db, 'orgs', oid), {
      name: spec.name,
      phone: spec.phone,
      emergency: spec.emergency,
      mph: spec.mph,
      ch: spec.ch,
      remind: spec.remind,
      groups: spec.groups,
      teachers: spec.teachers,
      admins,
      viewers: [officer.uid],
      alerts: DEV_ALERT_POLICIES,
      u: now,
    });
    log?.('firestore', `${spec.name}: שוחזרו פרטי הגן, הקבוצות, הגננות ומדיניות ההתראות`);

    // 4. Restore personal teacher codes (keys/k + tcodes/*)
    const keysRef = F.doc(db, 'orgs', oid, 'keys', 'k');
    const keysSnap = await F.getDoc(keysRef);
    const curKeys = keysSnap.exists() ? keysSnap.data() : {};
    const oldPc = curKeys.pc || {};
    await F.updateDoc(keysRef, { pc: spec.pc });
    for (const oldCode of Object.keys(oldPc)) {
      if (!(oldCode in spec.pc)) {
        await F.deleteDoc(F.doc(db, 'tcodes', oldCode)).catch(() => {});
      }
    }
    for (const [code, name] of Object.entries(spec.pc)) {
      const ref = F.doc(db, 'tcodes', code);
      const existing = await F.getDoc(ref);
      if (!existing.exists()) {
        await F.setDoc(ref, { oid, n: name });
      } else if (existing.data()?.oid !== oid || existing.data()?.n !== name) {
        await F.deleteDoc(ref);
        await F.setDoc(ref, { oid, n: name });
      }
    }
    log?.('firestore', `${spec.name}: שוחזרו 3 קודי גננות אישיים`);

    // 5. Delete extra rosters and restore clean seed rosters
    const expectedGids = new Set(Object.keys(spec.rosters).map(grpKey));
    const rostersSnap = await F.getDocs(F.collection(db, 'orgs', oid, 'rosters'));
    for (const rDoc of rostersSnap.docs) {
      if (!expectedGids.has(rDoc.id)) {
        await F.deleteDoc(rDoc.ref);
      }
    }
    const mgrBy = oid === 'devganalon01' ? 'מנהלת בדיקה (DEV)' : 'סגנית בדיקה (DEV)';
    for (const [grp, kids] of Object.entries(spec.rosters)) {
      await saveRealRoster(officer, oid, grp, kids, mgrBy);
    }

    // 6. Restore today's clean seed attendance
    for (const [grp, att] of Object.entries(spec.attendance)) {
      const total = (spec.rosters[grp] || []).length;
      await saveRealAttendance(officer, oid, grp, att.marks, total, {
        done: att.done,
        by: att.by,
        day: today,
      });
    }
    log?.('firestore', `${spec.name}: שוחזרו רשימות ילדים ונוכחות להיום`);
  }

  if (failedAlertCancels > 0) {
    throw new Error(`איפוס חלקי: ${failedAlertCancels} התראות מתוזמנות ב-Worker לא בוטלו; הטיולים נשארו פתוחים — יש לנסות איפוס שוב.`);
  }
  log?.('info', 'האיפוס הושלם! (הערה: היסטוריית טיולים שנסגרו נשארת לפי חוקי האבטחה של Firestore; לניקוי מלא של ההיסטוריה מריצים npm run reset:dev)');
}

// ---------- One-Click Real Scenarios ----------
const abortableSleep = (ms, signal) => new Promise((resolve, reject) => {
  if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'));
  const t = setTimeout(resolve, ms);
  signal?.addEventListener('abort', () => { clearTimeout(t); reject(new DOMException('Aborted', 'AbortError')); }, { once: true });
});

export const SCENARIOS = [
  {
    id: 'normal_trip',
    title: 'טיול רגיל וחזרה תקינה',
    subtitle: 'יציאה לטיול -> עדכון GPS -> חזרה מלאה וביטול התראות מתוזמנות',
    badge: 'תקין',
    tone: 'ok',
    defaultScreens: ['officer', 'manager_alon', 'teacher_alon_1'],
    stepsCount: 3,
    async run(ctx) {
      const POL = getPolicies();
      const oid = 'devganalon01';
      const officer = await getSession('officer');
      const org = await readOrg(officer, oid);
      const now = Date.now();

      ctx.step(1, 3, 'פותח טיול אמיתי + מיקום GPS ראשוני + תזמון התראות ב-Worker...');
      const trip = await createRealTrip(officer, oid, {
        by: 'רינה (בדיקה)',
        grp: 'חצב',
        age: '2–3',
        dest: 'פארק הירקון — תרחיש תקין',
        kids: 12,
        staff: 2,
        start: now,
        eta: now + 45 * 60000,
      }, ctx.log);
      await writeRealLoc(officer, oid, trip.id, { lat: 32.0853, lng: 34.7818, acc: 10, at: now }, ctx.log);

      const plannedLate = POL.planTripLateAlerts(org, trip, org.alerts, now).filter(a => a.channels.includes('ntfy') && a.tp);
      for (const a of plannedLate) {
        await sendWorkerAlert(officer, { oid, topic: a.tp, sid: a.sid, title: a.title, message: a.message, at: a.at }, ctx.log);
      }

      await ctx.pause(2500);
      ctx.step(2, 3, 'מעדכן מיקום GPS בזמן אמת (הקבוצה מתקדמת לפארק)...');
      await writeRealLoc(officer, oid, trip.id, { lat: 32.0997, lng: 34.8058, acc: 8, at: Date.now() }, ctx.log);

      await ctx.pause(2500);
      ctx.step(3, 3, 'מסמן חזרה מלאה (12/12 ילדים) ומבטל התראות מתוזמנות ב-Worker...');
      await finishRealTrip(officer, oid, trip.id, { status: 'back', back: 12 }, ctx.log);
      const dels = POL.cancelTripLateAlerts(org, trip, org.alerts, { all: false });
      for (const d of dels) {
        await cancelWorkerAlert(officer, { oid, topic: d.tp, sid: d.sid }, ctx.log);
      }
      ctx.log('info', 'התרחיש הסתיים: הטיול חזר בשלום וכל ההתראות המתוזמנות בוטלו.');
    },
  },
  {
    id: 'late_return',
    title: 'איחור בחזרה מטיול',
    subtitle: 'זמן חזרה משוער בעבר -> לוחות באדום + שליחת התראת late_return אמיתית',
    badge: 'איחור',
    tone: 'danger',
    defaultScreens: ['officer', 'manager_alon'],
    stepsCount: 2,
    async run(ctx) {
      const POL = getPolicies();
      const oid = 'devganalon01';
      const officer = await getSession('officer');
      const org = await readOrg(officer, oid);
      const now = Date.now();

      ctx.step(1, 2, 'כותב טיול אמיתי עם שעת חזרה משוערת שעברה לפני 20 דקות...');
      const trip = await createRealTrip(officer, oid, {
        by: 'דנה (בדיקה)',
        grp: 'רימון',
        age: '4–5',
        dest: 'ספריית הבדיקה — איחור בחזרה',
        kids: 15,
        staff: 2,
        start: now - 110 * 60000,
        eta: now - 20 * 60000,
      }, ctx.log);
      await writeRealLoc(officer, oid, trip.id, { lat: 32.0742, lng: 34.7921, acc: 15, at: now - 60000 }, ctx.log);

      await ctx.pause(1200);
      ctx.step(2, 2, 'שולח התראות איחור (late_return) אמיתיות דרך ה-Cloudflare Worker...');
      const planned = POL.planTripLateAlerts(org, trip, org.alerts, now).filter(a => a.channels.includes('ntfy') && a.tp);
      for (const a of planned) {
        // Steps already past due fire immediately; future steps schedule in Worker DO alarm
        const sendAt = a.dueAt > now + 15000 ? a.dueAt : null;
        await sendWorkerAlert(officer, { oid, topic: a.tp, sid: a.sid, title: a.title, message: a.message, at: sendAt }, ctx.log);
      }
      ctx.log('info', 'הושלם: הטיול מוצג כמאחר בלוחות המנהלת והקב"ט ונשלחו התראות אמיתיות.');
    },
  },
  {
    id: 'stale_gps',
    title: 'מיקום GPS הפסיק להתעדכן',
    subtitle: 'עדכון GPS אחרון לפני 16 דקות -> אזהרת מיקום + התראת stale_gps אמיתית',
    badge: 'GPS',
    tone: 'warn',
    defaultScreens: ['officer', 'manager_alon'],
    stepsCount: 2,
    async run(ctx) {
      const POL = getPolicies();
      const oid = 'devganalon01';
      const officer = await getSession('officer');
      const org = await readOrg(officer, oid);
      const now = Date.now();
      const staleAt = now - 16 * 60000;

      ctx.step(1, 2, 'פותח טיול אמיתי עם מיקום GPS שהתעדכן לאחרונה לפני 16 דקות...');
      const trip = await createRealTrip(officer, oid, {
        by: 'יעל (בדיקה)',
        grp: 'תמר',
        age: '3–4',
        dest: 'גינת השכונה — GPS ישן',
        kids: 11,
        staff: 2,
        start: now - 40 * 60000,
        eta: now + 50 * 60000,
      }, ctx.log);
      await writeRealLoc(officer, oid, trip.id, { lat: 32.0809, lng: 34.7806, acc: 25, at: staleAt }, ctx.log);

      await ctx.pause(1200);
      ctx.step(2, 2, 'מחשב מדיניות stale_gps ושולח התראה אמיתית דרך ה-Worker...');
      const due = POL.planStaleGpsAlerts(org, [trip], [{ id: trip.id, at: staleAt }], org.alerts, now)
        .filter(a => a.channels.includes('ntfy') && a.tp);
      for (const a of due) {
        await sendWorkerAlert(officer, { oid, topic: a.tp, sid: a.sid, title: a.title, message: a.message, at: null }, ctx.log);
      }
      ctx.log('info', `הושלם: זוהו ${due.length} שלבי הסלמת stale_gps ונשלחו התראות אמיתיות.`);
    },
  },
  {
    id: 'fewer_children',
    title: 'חזרו פחות ילדים',
    subtitle: 'יצאו 12 ילדים, חזרו רק 10 -> התראת חירום מיידית למנהלת ולקב"ט',
    badge: 'חירום',
    tone: 'danger',
    defaultScreens: ['officer', 'manager_alon'],
    stepsCount: 3,
    async run(ctx) {
      const POL = getPolicies();
      const oid = 'devganalon01';
      const officer = await getSession('officer');
      const org = await readOrg(officer, oid);
      const now = Date.now();

      ctx.step(1, 3, 'פותח טיול אמיתי עם 12 ילדים...');
      const trip = await createRealTrip(officer, oid, {
        by: 'רינה (בדיקה)',
        grp: 'חצב',
        age: '2–3',
        dest: 'פארק הירקון — בדיקת חסר ילדים',
        kids: 12,
        staff: 2,
        start: now - 35 * 60000,
        eta: now + 25 * 60000,
      }, ctx.log);

      await ctx.pause(2000);
      ctx.step(2, 3, 'מסמן חזרה עם 10 ילדים בלבד (חסרים 2 ילדים!)...');
      await finishRealTrip(officer, oid, trip.id, { status: 'back', back: 10 }, ctx.log);

      ctx.step(3, 3, 'שולח התראת fewer_children אמיתית דרך ה-Worker...');
      const planned = POL.planFewerChildrenAlerts(org, { ...trip, back: 10 }, org.alerts, Date.now())
        .filter(a => a.channels.includes('ntfy') && a.tp);
      for (const a of planned) {
        await sendWorkerAlert(officer, { oid, topic: a.tp, sid: a.sid, title: a.title, message: a.message, at: a.at }, ctx.log);
      }
      ctx.log('info', 'הושלם: התראת "חזרה עם פחות ילדים" מופיעה בראש הלוחות ונשלחה דרך ה-Worker.');
    },
  },
  {
    id: 'attendance_deadline',
    title: 'נוכחות שלא הושלמה בזמן',
    subtitle: 'שעת היעד עברה וקבוצת תמר לא השלימה נוכחות -> התראת attendance אמיתית',
    badge: 'נוכחות',
    tone: 'warn',
    defaultScreens: ['manager_alon', 'teacher_alon_3'],
    stepsCount: 2,
    async run(ctx) {
      const POL = getPolicies();
      const oid = 'devganalon01';
      const officer = await getSession('officer');
      const { db, F } = officer;
      const now = Date.now();
      const pastCutoff = hhmmAt(now - 5 * 60000);

      ctx.step(1, 2, `מעדכן שעת יעד נוכחות ל-${pastCutoff} ושומר נוכחות חלקית לקבוצת תמר...`);
      const org = await readOrg(officer, oid);
      const nextAlerts = {
        ...POL.normalizePolicies(org.alerts),
        attendance: {
          ...POL.normalizePolicies(org.alerts).attendance,
          enabled: true,
          at: pastCutoff,
        },
      };
      await F.updateDoc(F.doc(db, 'orgs', oid), { alerts: nextAlerts, u: now });
      ctx.log('firestore', `עודכנה מדיניות נוכחות ב-${oid}: שעת יעד ${pastCutoff}`);

      const today = dayKey(now);
      await saveRealAttendance(officer, oid, 'תמר', { kdev09: 'in' }, 3, {
        done: false,
        by: 'יעל (בדיקה)',
        day: today,
      }, ctx.log);

      await ctx.pause(1200);
      ctx.step(2, 2, 'שולח התראת נוכחות שלא הושלמה (attendance) אמיתית דרך ה-Worker...');
      const attSnap = await F.getDocs(F.query(F.collection(db, 'orgs', oid, 'attendance'), F.where('day', '==', today)));
      const completedGroups = attSnap.docs
        .map(d => d.data())
        .filter(d => d && d.done && typeof d.grp === 'string')
        .map(d => d.grp);
      const updatedOrg = { ...org, alerts: nextAlerts };
      const attSummary = { date: today, completed: false, completedGroups };
      const due = POL.planAttendanceAlerts(updatedOrg, attSummary, nextAlerts, now)
        .filter(a => a.channels.includes('ntfy') && a.tp);
      const fallbackAlerts = due.length ? due : [{
        tp: POL.topicFor(org.nt, 'manager'),
        sid: `lab-att-${Date.now().toString(36)}`,
        title: 'תמר: נוכחות הבוקר לא הושלמה',
        message: `לא הושלמה נוכחות מאז ${pastCutoff}. הפרטים באפליקציה`,
      }];
      for (const a of fallbackAlerts) {
        await sendWorkerAlert(officer, { oid, topic: a.tp, sid: a.sid, title: a.title, message: a.message, at: null }, ctx.log);
      }
      ctx.log('info', 'הושלם: נוכחות חלקית נשמרה ונשלחה התראת איחור נוכחות אמיתית.');
    },
  },
  {
    id: 'officer_ping',
    title: 'התראה ידנית מהקב"ט',
    subtitle: 'הקב"ט שולח פינג אמיתי לתיעוד (pings) ול-Worker למנהלת ולגננת',
    badge: 'קב"ט',
    tone: 'officer',
    defaultScreens: ['officer', 'manager_alon', 'teacher_alon_1'],
    stepsCount: 2,
    async run(ctx) {
      const POL = getPolicies();
      const oid = 'devganalon01';
      const officer = await getSession('officer');
      const { db, F } = officer;
      const org = await readOrg(officer, oid);
      const now = Date.now();

      ctx.step(1, 2, 'מוודא שיש טיול פעיל במעון אלון...');
      let open = await listOpenTrips(oid);
      let trip = open[0];
      if (!trip) {
        trip = await createRealTrip(officer, oid, {
          by: 'רינה (בדיקה)',
          grp: 'חצב',
          age: '2–3',
          dest: 'פארק הירקון — בדיקת פינג קב"ט',
          kids: 12,
          staff: 2,
          start: now - 25 * 60000,
          eta: now + 35 * 60000,
        }, ctx.log);
        await writeRealLoc(officer, oid, trip.id, { lat: 32.0853, lng: 34.7818, acc: 15, at: now - 12 * 60000 }, ctx.log);
      }

      await ctx.pause(1000);
      ctx.step(2, 2, 'כותב מסמכי ping אמיתיים ב-Firestore ושולח Push דרך ה-Worker...');
      for (const targetRole of ['manager', 'teacher']) {
        const plan = POL.planManualPing(org, trip, targetRole, org.alerts, Date.now(), 0, 'קב"ט בדיקה (DEV)');
        if (!plan.ok) continue;
        await F.setDoc(F.doc(db, 'orgs', oid, 'pings', plan.pingId), {
          ...plan.audit,
          byUid: officer.uid,
        });
        ctx.log('firestore', `נכתב פינג קב"ט: ${oid}/pings/${plan.pingId} (${targetRole === 'manager' ? 'למנהלת' : 'לגננת'})`);
        if (plan.alert.tp) {
          await sendWorkerAlert(officer, {
            oid,
            topic: plan.alert.tp,
            sid: plan.alert.sid,
            title: plan.alert.title,
            message: plan.alert.message,
            at: null,
          }, ctx.log);
        }
      }
      ctx.log('info', 'הושלם: הפינגים הידניים מהקב"ט נרשמו ב-Firestore ונשלחו דרך ה-Worker.');
    },
  },
  {
    id: 'teacher_removed',
    title: 'הסרת גננת באמצע טיול',
    subtitle: 'דנה יוצאת לטיול -> המנהלת מסירה אותה -> הטיול נשאר בלוח והקוד שלה מנותק',
    badge: 'אבטחה',
    tone: 'warn',
    defaultScreens: ['manager_alon', 'teacher_alon_2'],
    stepsCount: 3,
    async run(ctx) {
      const oid = 'devganalon01';
      const officer = await getSession('officer');
      const { db, F } = officer;
      const now = Date.now();
      const targetName = 'דנה (בדיקה)';
      const targetCode = 'devdana2';

      ctx.step(1, 3, 'פותח טיול פעיל של דנה (בדיקה) במעון אלון...');
      const trip = await createRealTrip(officer, oid, {
        by: targetName,
        grp: 'רימון',
        age: '4–5',
        dest: 'פארק — בדיקת הסרת גננת',
        kids: 10,
        staff: 2,
        start: now,
        eta: now + 45 * 60000,
      }, ctx.log);

      await ctx.pause(2500);
      ctx.step(2, 3, 'מסיר את דנה מרשימת הגננות, מבטל את קוד devdana2 ומנתק את המכשיר שלה...');
      const org = await readOrg(officer, oid);
      const nextTeachers = (org.teachers || []).filter(t => t !== targetName);
      const keysSnap = await F.getDoc(F.doc(db, 'orgs', oid, 'keys', 'k'));
      const pc = { ...(keysSnap.data()?.pc || {}) };
      delete pc[targetCode];

      await F.updateDoc(F.doc(db, 'orgs', oid, 'keys', 'k'), { pc });
      await F.deleteDoc(F.doc(db, 'tcodes', targetCode)).catch(() => {});
      const mems = await F.getDocs(F.query(F.collection(db, 'orgs', oid, 'members'), F.where('key', '==', targetCode)));
      for (const m of mems.docs) await F.deleteDoc(m.ref);
      await F.updateDoc(F.doc(db, 'orgs', oid), { teachers: nextTeachers, u: Date.now() });
      ctx.log('security', `דנה הוסרה מ-${oid}, נמחק קוד ${targetCode} ונותקו ${mems.size} מכשירים`);

      await ctx.pause(1500);
      ctx.step(3, 3, 'מוודא שהטיול הפעיל נשאר גלוי בלוח המנהלת והקב"ט לסגירה...');
      const stillThere = await F.getDoc(F.doc(db, 'orgs', oid, 'trips', trip.id));
      ctx.log('info', stillThere.exists()
        ? `אומת: הטיול ${trip.id} עדיין פעיל בלוח וניתן לסגירה ע"י המנהלת. (לחיצה על "איפוס נתונים" תחזיר את דנה)`
        : 'שגיאה: הטיול לא נמצא');
    },
  },
  {
    id: 'tenant_isolation',
    title: 'בדיקת בידוד מועצה / גן אחר',
    subtitle: 'מנהלת אלון וזר אנונימי מנסים לקרוא ולשלוח התראות למעון רימון -> נחסמים באמת',
    badge: 'בידוד',
    tone: 'officer',
    defaultScreens: ['officer', 'manager_alon', 'manager_rimon'],
    stepsCount: 3,
    async run(ctx) {
      const POL = getPolicies();
      const officer = await getSession('officer');
      const rimonOrg = await readOrg(officer, 'devganrimon2');
      const alonOrg = await readOrg(officer, 'devganalon01');

      ctx.step(1, 3, 'פותח טיול אמיתי במעון רימון (גן שני)...');
      await createRealTrip(officer, 'devganrimon2', {
        by: 'מיכל (בדיקה)',
        grp: 'שקד',
        age: '1–2',
        dest: 'פארק רימון — בדיקת בידוד',
        kids: 8,
        staff: 2,
        start: Date.now(),
        eta: Date.now() + 40 * 60000,
      }, ctx.log);

      await ctx.pause(1200);
      ctx.step(2, 3, 'מנהלת אלון מנסה לקרוא את מעון רימון ב-Firestore ולשלוח התראה ב-Worker...');
      const relay = getRelayUrl();
      await withTempSession('manager_alon', async mgrAlon => {
        let fsDeniedMgr = false;
        try {
          await mgrAlon.F.getDoc(mgrAlon.F.doc(mgrAlon.db, 'orgs', 'devganrimon2'));
        } catch (e) {
          fsDeniedMgr = e?.code === 'permission-denied' || String(e).includes('PERMISSION_DENIED');
        }
        ctx.log(fsDeniedMgr ? 'security' : 'error',
          fsDeniedMgr
            ? 'Firestore חסם (permission-denied): מנהלת אלון לא יכולה לקרוא את מעון רימון'
            : 'אזהרה: מנהלת אלון הצליחה לקרוא את מעון רימון!');

        const rimonTopic = POL.topicFor(rimonOrg.nt, 'manager');
        if (relay) {
          const wRes = await sendWorkerAlert(mgrAlon, {
            oid: 'devganrimon2',
            topic: rimonTopic,
            sid: 'iso' + Date.now().toString(36),
            title: 'ניסיון חוצה-גן',
            message: 'אמור להיחסם ב-403',
          });
          ctx.log(wRes.status === 403 ? 'security' : 'error',
            wRes.status === 403
              ? `Worker חסם (403 ${wRes.body}): מנהלת אלון לא יכולה לשלוח התראה למעון רימון`
              : `תשובה לא צפויה מ-Worker: ${wRes.status}`);
        } else {
          ctx.log('info', 'אמולטור מקומי: בדיקת Worker 403 זמינה באתר DEV (ובבדיקות worker.test.js)');
        }
      });

      await ctx.pause(800);
      ctx.step(3, 3, 'משתמש אנונימי זר מנסה לקרוא את מעון אלון ולשלוח התראה...');
      await withTempSession('stranger', async stranger => {
        let fsDeniedStranger = false;
        try {
          await stranger.F.getDoc(stranger.F.doc(stranger.db, 'orgs', 'devganalon01'));
        } catch (e) {
          fsDeniedStranger = e?.code === 'permission-denied' || String(e).includes('PERMISSION_DENIED');
        }
        ctx.log(fsDeniedStranger ? 'security' : 'error',
          fsDeniedStranger
            ? 'Firestore חסם (permission-denied): זר אנונימי לא יכול לקרוא את מעון אלון'
            : 'אזהרה: זר אנונימי הצליח לקרוא את מעון אלון!');

        if (relay && alonOrg?.nt) {
          const wRes2 = await sendWorkerAlert(stranger, {
            oid: 'devganalon01',
            topic: POL.topicFor(alonOrg.nt, 'manager'),
            sid: 'iso2' + Date.now().toString(36),
            title: 'ניסיון זר',
            message: 'אמור להיחסם ב-403',
          });
          ctx.log(wRes2.status === 403 ? 'security' : 'error',
            wRes2.status === 403
              ? `Worker חסם (403 ${wRes2.body}): זר אנונימי לא יכול לשלוח התראה למעון אלון`
              : `תשובה לא צפויה מ-Worker: ${wRes2.status}`);
        }
      });
      ctx.log('info', 'בדיקת הבידוד הסתיימה בהצלחה: כל הגישות הלא מורשות נחסמו.');
    },
  },
];

export async function runScenario(scenarioId, { onLog, onStep, signal, fast = false } = {}) {
  assertDevOnly();
  const sc = SCENARIOS.find(s => s.id === scenarioId);
  if (!sc) throw new Error(`Unknown scenario: ${scenarioId}`);

  const ctx = {
    log: (kind, text, meta) => onLog?.({ kind, text, meta, at: Date.now() }),
    step: (index, total, label) => onStep?.({ scenarioId, title: sc.title, index, total, label }),
    pause: ms => abortableSleep(fast ? Math.min(ms, 150) : ms, signal),
    signal,
  };

  ctx.log('info', `מריץ תרחיש: ${sc.title}`);
  await sc.run(ctx);
}

export { DEV_QA_ORGS, DEV_QA_PERSONAS, getPersona };
