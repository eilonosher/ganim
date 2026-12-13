// The database: Firebase (Auth + Firestore) on the free plan, project gan-tiyulim-db.
// The web key is public by design; what anyone may read or write is decided by firestore.rules.
const B = 'https://www.gstatic.com/firebasejs/10.12.2/';
const CONF = { apiKey: 'AIzaSyAPYghAqkjQskLZN1Cq_Xl3cBcI6hTEPQg', authDomain: 'gan-tiyulim-db.firebaseapp.com', projectId: 'gan-tiyulim-db', appId: '1:587808049298:web:677216571055820b207e4b' };
let A, F, auth, db;
export async function init() {
  if (db) return;
  const [{ initializeApp }, a, f] = await Promise.all([import(B + 'firebase-app.js'), import(B + 'firebase-auth.js'), import(B + 'firebase-firestore.js')]);
  A = a; F = f;
  const app = initializeApp(CONF);
  auth = A.getAuth(app);
  // trips reported without signal are kept on the phone and sent when it comes back
  try { db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }); } catch { db = F.getFirestore(app); }
  if (location.hostname === 'localhost' || location.hostname.startsWith('127.')) {
    A.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    F.connectFirestoreEmulator(db, '127.0.0.1', 8085);
  }
  await auth.authStateReady();
}
export const user = () => auth?.currentUser || null;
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
  await F.setDoc(d(oid), { ...o, admins: [me], ...(owned ? { owner: me, viewers: [me] } : {}), nt: 'gan' + rid(24), createdAt: now, u: now });
  const tc = tcode();
  await F.setDoc(d(oid, 'keys', 'k'), { tk: rid(24), mk, vk: rid(24), tc });
  await F.setDoc(codeDoc(mk), { oid });
  await F.setDoc(tcodeDoc(tc), { oid });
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
// places opened before teacher codes get one the first time a manager opens the settings
export async function teacherCodeOf(oid, k) {
  if (k.tc) return k.tc;
  const tc = tcode();
  await F.updateDoc(d(oid, 'keys', 'k'), { tc });
  await F.setDoc(tcodeDoc(tc), { oid });
  return tc;
}
// a teacher types the code the manager sent; joining checks it against the place's current code
export async function placeOfTeacherCode(c) {
  const s = await F.getDoc(tcodeDoc(c));
  if (!s.exists()) throw Object.assign(new Error('no such code'), { code: 'not-found' });
  return s.data().oid;
}
// a teacher left: every teacher's phone is disconnected, and the new link and code go to the ones who stay
export async function kickTeachers(oid) {
  const old = (await getKeys(oid))?.tc, tc = tcode();
  await F.updateDoc(d(oid, 'keys', 'k'), { tk: rid(24), tc });
  await F.setDoc(tcodeDoc(tc), { oid });
  if (old) await F.deleteDoc(tcodeDoc(old)).catch(() => {});
  const q = await F.getDocs(F.query(F.collection(db, 'orgs', oid, 'members'), F.where('role', '==', 'teacher')));
  await Promise.all(q.docs.map(x => F.deleteDoc(x.ref)));
  // open phones learn it from their watch on the place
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
export async function join(oid, key, role) {
  const ref = d(oid, 'members', user().uid);
  const s = await F.getDoc(ref).catch(() => null);
  if (!(s?.exists() && s.data().key === key && s.data().role === role)) {
    if (s?.exists()) await F.deleteDoc(ref);
    await F.setDoc(ref, { role, key, at: Date.now() });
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
export async function monthTrips(oid, month) {
  const s = await F.getDocs(F.query(F.collection(db, 'orgs', oid, 'trips'), F.where('month', '==', month)));
  return s.docs.map(x => ({ id: x.id, ...x.data() }));
}
