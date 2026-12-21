// The database: Firebase (Auth + Firestore), isolated per environment via env-config.js.
// DEV / localhost / preview hosts use eilontomerrest (never production gan-tiyulim-db).
// The web key is public by design; what anyone may read or write is decided by firestore.rules.
import { resolveEnv } from './env-config.js';

const B = 'https://www.gstatic.com/firebasejs/10.12.2/';
export const env = resolveEnv();
export const isProd = env.isProd;
export const devSlot = (() => {
  if (isProd) return '';
  try {
    const s = new URLSearchParams(location.search).get('devslot') || '';
    return /^[a-z0-9_-]{1,40}$/i.test(s) ? s : '';
  } catch { return ''; }
})();

let A, F, auth, db, emu = false;
export async function init() {
  if (db) return;
  const [{ initializeApp }, a, f] = await Promise.all([import(B + 'firebase-app.js'), import(B + 'firebase-auth.js'), import(B + 'firebase-firestore.js')]);
  A = a; F = f;
  // In DEV multi-device QA (?devslot=...), isolate Auth & Firestore in memory per frame/window so multiple users run side by side.
  const app = devSlot ? initializeApp(env.firebase, 'devqa-' + devSlot) : initializeApp(env.firebase);
  if (devSlot) {
    try { auth = A.initializeAuth(app, { persistence: [A.browserSessionPersistence, A.inMemoryPersistence] }); } catch { auth = A.getAuth(app); }
    try { db = F.initializeFirestore(app, { localCache: F.memoryLocalCache() }); } catch { db = F.getFirestore(app); }
  } else {
    auth = A.getAuth(app);
    // trips reported without signal are kept on the phone and sent when it comes back
    try { db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }); } catch { db = F.getFirestore(app); }
  }
  if (env.emulators) {
    emu = true;
    A.connectAuthEmulator(auth, env.emulators.authUrl, { disableWarnings: true });
    F.connectFirestoreEmulator(db, env.emulators.firestoreHost, env.emulators.firestorePort);
  }
  await auth.authStateReady();
}
export const user = () => auth?.currentUser || null;
export async function authSession() {
  const u = user();
  if (!u) return null;
  const idToken = await u.getIdToken();
  return {
    uid: u.uid,
    idToken,
    refreshToken: u.refreshToken || '',
    apiKey: env.firebase.apiKey,
    projectId: env.firebase.projectId,
    firestoreOrigin: emu ? `http://${env.emulators.firestoreHost}:${env.emulators.firestorePort}` : 'https://firestore.googleapis.com',
    authOrigin: emu ? `${env.emulators.authUrl}/securetoken.googleapis.com` : 'https://securetoken.googleapis.com',
  };
}
export const isManager = () => !!user() && !user().isAnonymous;
export const email = () => user()?.email || '';
export const signUp = (e, p) => A.createUserWithEmailAndPassword(auth, e, p);
export const signIn = (e, p) => A.signInWithEmailAndPassword(auth, e, p);
export const reset = e => A.sendPasswordResetEmail(auth, e);
export const signOut = () => A.signOut(auth);
export async function anon() { if (!user()) await A.signInAnonymously(auth); }

const rid = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
export const newId = () => Date.now().toString(36) + rid(8);
const d = (...p) => F.doc(db, 'orgs', ...p);

// a manager code is short enough to type: no 0/o, 1/l/i
const code = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const codeDoc = c => F.doc(db, 'codes', c);
// a teacher code is shorter still: a teacher types it once instead of opening the long link
const tcode = () => code().slice(0, 8);
const tcodeDoc = c => F.doc(db, 'tcodes', c);
// owned: opened by a security officer (קב"ט), who stays its admin and viewer
export async function createOrg(o, owned = false) {
  const oid = rid(16), now = Date.now(), mk = code(), me = user().uid;
  await F.setDoc(d(oid), { ...o, admins: [me], ...(owned ? { owner: me, viewers: [me] } : {}), nt: env.ntfyPrefix + rid(24), createdAt: now, u: now });
  await F.setDoc(d(oid, 'keys', 'k'), { tk: rid(24), mk, vk: rid(24), pc: {} });
  await F.setDoc(codeDoc(mk), { oid });
  return oid;
}
export const saveOrg = (oid, o) => F.updateDoc(d(oid), { ...o, u: Date.now() });
export const getKeys = async oid => (await F.getDoc(d(oid, 'keys', 'k'))).data() || null;
// a new key: links sent before stop letting new phones join
export async function newKey(oid, which) {
  if (which !== 'mk') return F.updateDoc(d(oid, 'keys', 'k'), { [which]: rid(24) });
  const old = (await getKeys(oid))?.mk, mk = code();
  await F.updateDoc(d(oid, 'keys', 'k'), { mk });
  await F.setDoc(codeDoc(mk), { oid });
  if (old) await F.deleteDoc(codeDoc(old)).catch(() => {});
  return mk;
}
// a manager types the code the security officer gave her
export async function joinCode(c) {
  const s = await F.getDoc(codeDoc(c));
  if (!s.exists()) throw Object.assign(new Error('no such code'), { code: 'not-found' });
  const { oid } = s.data();
  await join(oid, c, 'manager');
  return { oid, ...(await F.getDoc(d(oid))).data() };
}
// every teacher has a code of her own (keys.pc: code -> name), so taking one teacher out never touches the others.
// Teachers added get a code, and the code of a name no longer listed stops working and its phones are disconnected.
export async function teacherCodes(oid, names) {
  const pc = { ...((await getKeys(oid))?.pc || {}) }, of = new Map(Object.entries(pc).map(([c, n]) => [n, c]));
  const gone = Object.keys(pc).filter(c => !names.includes(pc[c])), made = names.filter(n => !of.has(n)).map(n => [tcode(), n]);
  if (gone.length || made.length) {
    for (const c of gone) delete pc[c];
    for (const [c, n] of made) { pc[c] = n; of.set(n, c); }
    await F.updateDoc(d(oid, 'keys', 'k'), { pc });
    await Promise.all(made.map(([c, n]) => F.setDoc(tcodeDoc(c), { oid, n })));
    await Promise.all(gone.map(async c => {
      await F.deleteDoc(tcodeDoc(c)).catch(() => {});
      const q = await F.getDocs(F.query(F.collection(db, 'orgs', oid, 'members'), F.where('key', '==', c)));
      await Promise.all(q.docs.map(x => F.deleteDoc(x.ref)));
    }));
    // open phones learn it from their watch on the place
    if (gone.length) await F.updateDoc(d(oid), { u: Date.now() });
  }
  return names.map(n => [n, of.get(n)]);
}
// a teacher types the code the manager sent: { oid, n } (n: whose code it is; none for the old shared code)
export async function placeOfTeacherCode(c) {
  const s = await F.getDoc(tcodeDoc(c));
  if (!s.exists()) throw Object.assign(new Error('no such code'), { code: 'not-found' });
  return s.data();
}
export const teacherOfCode = async (oid, c) => { const s = await F.getDoc(tcodeDoc(c)); return s.exists() && s.data().oid === oid ? s.data().n || '' : ''; };
// phones still in by the old shared link or code, from before every teacher had a code of her own
export async function sharedPhones(oid) {
  const q = await F.getDocs(F.query(F.collection(db, 'orgs', oid, 'members'), F.where('role', '==', 'teacher')));
  return q.docs.filter(x => !('n' in x.data())).length;
}
// names of teachers who have already joined with their personal code
export async function joinedTeachers(oid) {
  const q = await F.getDocs(F.query(F.collection(db, 'orgs', oid, 'members'), F.where('role', '==', 'teacher')));
  return [...new Set(q.docs.map(x => x.data().n).filter(Boolean))];
}
// the old shared link and code stop working, and the phones that came in with them are disconnected
export async function kickTeachers(oid) {
  const old = (await getKeys(oid))?.tc;
  await F.updateDoc(d(oid, 'keys', 'k'), { tk: rid(24), tc: F.deleteField() });
  if (old) await F.deleteDoc(tcodeDoc(old)).catch(() => {});
  const q = await F.getDocs(F.query(F.collection(db, 'orgs', oid, 'members'), F.where('role', '==', 'teacher')));
  await Promise.all(q.docs.filter(x => !('n' in x.data())).map(x => F.deleteDoc(x.ref)));
  await F.updateDoc(d(oid), { u: Date.now() });
}
// the owner takes every other manager out: a new code, and admins back to the owner alone
// one batch: a removed manager never sees the new code while she is still an admin
export async function dropManagers(oid) {
  const old = (await getKeys(oid))?.mk, mk = code(), b = F.writeBatch(db);
  b.update(d(oid, 'keys', 'k'), { mk });
  b.update(d(oid), { admins: [user().uid], mph: '', u: Date.now() });
  await b.commit();
  await F.setDoc(codeDoc(mk), { oid });
  if (old) await F.deleteDoc(codeDoc(old)).catch(() => {});
  return mk;
}
export const watchOrg = (oid, cb, err) => F.onSnapshot(d(oid), s => cb(s.exists() ? s.data() : null), err);
export async function myOrgs() {
  const q = await F.getDocs(F.query(F.collection(db, 'orgs'), F.where('admins', 'array-contains', user().uid)));
  return q.docs.map(x => ({ oid: x.id, ...x.data() }));
}
// the daycares a security officer (קב"ט) joined with their viewer links
export async function viewOrgs() {
  const q = await F.getDocs(F.query(F.collection(db, 'orgs'), F.where('viewers', 'array-contains', user().uid)));
  return q.docs.map(x => ({ oid: x.id, ...x.data() }));
}
export async function join(oid, key, role, n = '') {
  const ref = d(oid, 'members', user().uid);
  const s = await F.getDoc(ref).catch(() => null);
  if (!(s?.exists() && s.data().key === key && s.data().role === role && (s.data().n || '') === n)) {
    if (s?.exists()) await F.deleteDoc(ref);
    await F.setDoc(ref, { role, key, at: Date.now(), ...(n ? { n } : {}) });
  }
  const list = { manager: 'admins', viewer: 'viewers' }[role];
  if (list) {
    const o = (await F.getDoc(d(oid))).data(), had = o[list] || [];
    if (!had.includes(user().uid)) await F.updateDoc(d(oid), { [list]: [...had, user().uid] });
  }
}
export const putTrip = (oid, tid, t) => F.setDoc(d(oid, 'trips', tid), t);
export const patchTrip = (oid, tid, p) => F.updateDoc(d(oid, 'trips', tid), p);
// open trips (of any day) and everything since `since`, kept live
export function watchTrips(oid, since, cb, err) {
  const c = F.collection(db, 'orgs', oid, 'trips'), seen = [new Map(), new Map()];
  const sub = (q, i) => F.onSnapshot(q, s => { seen[i] = new Map(s.docs.map(x => [x.id, { id: x.id, ...x.data() }])); cb([...new Map([...seen[1], ...seen[0]]).values()]); }, err);
  const u = [sub(F.query(c, F.where('status', '==', 'out')), 0), sub(F.query(c, F.where('start', '>=', since)), 1)];
  return () => u.forEach(f => f());
}
// where a group on a trip is now: one document per open trip, written by the teacher's phone, read by the boards only
export const putLoc = (oid, tid, l) => F.setDoc(d(oid, 'locs', tid), l);
export const dropLoc = (oid, tid) => F.deleteDoc(d(oid, 'locs', tid));
export const watchLocs = (oid, cb, err) => F.onSnapshot(F.collection(db, 'orgs', oid, 'locs'), s => cb(s.docs.map(x => ({ id: x.id, ...x.data() }))), err);
// per-group children rosters and daily attendance: isolated to this daycare's managers and active teachers
export const putRoster = (oid, gid, r) => F.setDoc(d(oid, 'rosters', gid), r);
export const watchRosters = (oid, cb, err) => F.onSnapshot(F.collection(db, 'orgs', oid, 'rosters'), s => cb(s.docs.map(x => ({ id: x.id, ...x.data() }))), err);
export const putAttendance = (oid, aid, a) => F.setDoc(d(oid, 'attendance', aid), a);
export const mergeAttendance = (oid, aid, gid, fn) => F.runTransaction(db, async tx => {
  const ref = d(oid, 'attendance', aid);
  const [snap, rSnap] = await Promise.all([tx.get(ref), tx.get(d(oid, 'rosters', gid))]);
  const next = fn(snap.exists() ? snap.data() : null, rSnap.exists() ? rSnap.data() : null);
  tx.set(ref, next);
  return next;
});
export const watchAttendance = (oid, day, cb, err) => F.onSnapshot(F.query(F.collection(db, 'orgs', oid, 'attendance'), F.where('day', '==', day)), s => cb(s.docs.map(x => ({ id: x.id, ...x.data() }))), err);
export async function getAttendance(oid, day) {
  const s = await F.getDocs(F.query(F.collection(db, 'orgs', oid, 'attendance'), F.where('day', '==', day)));
  return s.docs.map(x => ({ id: x.id, ...x.data() }));
}
export async function openTrips(oid) {
  const s = await F.getDocs(F.query(F.collection(db, 'orgs', oid, 'trips'), F.where('status', '==', 'out')));
  return s.docs.map(x => ({ id: x.id, ...x.data() }));
}
export async function myOpenTrip(oid) {
  const me = user()?.uid;
  if (!me) return null;
  const list = (await openTrips(oid)).filter(t => t.uid === me).sort((a, b) => b.start - a.start);
  return list[0] || null;
}
// manual GPS alert pings (audit + in-app delivery)
export const putPing = (oid, pid, p) => F.setDoc(d(oid, 'pings', pid), p);
export const watchPings = (oid, cb, err) => F.onSnapshot(F.collection(db, 'orgs', oid, 'pings'), s => cb(s.docs.map(x => ({ id: x.id, ...x.data() }))), err);
export const watchPing = (oid, pid, cb, err) => F.onSnapshot(d(oid, 'pings', pid), s => cb(s.exists() ? { id: s.id, ...s.data() } : null), err);
export async function monthTrips(oid, month) {
  const q = F.query(F.collection(db, 'orgs', oid, 'trips'), F.where('month', '==', month));
  const s = F.getDocsFromServer ? await F.getDocsFromServer(q) : await F.getDocs(q);
  if (s.metadata?.fromCache && !s.docs.length) throw Object.assign(new Error('offline'), { code: 'unavailable' });
  return s.docs.map(x => ({ id: x.id, ...x.data() }));
}
const officerDoc = (u = user()?.uid) => F.doc(db, 'officers', u);
export async function getOfficerProfile() {
  const s = await F.getDoc(officerDoc());
  return s.exists() ? s.data() : null;
}
export const watchOfficerProfile = (cb, err) => F.onSnapshot(officerDoc(), s => cb(s.exists() ? s.data() : null), err);
// saves the officer's council logo and propagates it to every facility he owns
export async function saveCouncilLogo(logo, ownedOids = []) {
  const now = Date.now(), ids = [...new Set(ownedOids.filter(Boolean))];
  await F.setDoc(officerDoc(), { logo, u: now });
  for (let i = 0; i < ids.length; i += 400) {
    const b = F.writeBatch(db);
    for (const id of ids.slice(i, i + 400)) b.update(d(id), { logo, u: now });
    await b.commit();
  }
}
