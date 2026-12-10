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
  if (['localhost', '127.0.0.1'].includes(location.hostname)) {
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

export async function createOrg(o) {
  const oid = rid(16), now = Date.now();
  await F.setDoc(d(oid), { ...o, admins: [user().uid], nt: 'gan' + rid(24), createdAt: now, u: now });
  await F.setDoc(d(oid, 'keys', 'k'), { tk: rid(24), mk: rid(24), vk: rid(24) });
  return oid;
}
export const saveOrg = (oid, o) => F.updateDoc(d(oid), { ...o, u: Date.now() });
export const getKeys = async oid => (await F.getDoc(d(oid, 'keys', 'k'))).data() || null;
// a new key: links sent before stop letting new phones join
export const newKey = (oid, which) => F.updateDoc(d(oid, 'keys', 'k'), { [which]: rid(24) });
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
