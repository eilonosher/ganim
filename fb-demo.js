// The live demo's stand-in for fb.js: the same calls, on demo-db.js in demo.html's memory instead of Firebase.
// Each phone of the demo (?demo=k|m|t) is its own user; nothing is sent anywhere.
const ROLE = new URLSearchParams(location.search).get('demo');
const S = top.ganimDemo, D = S.db;
const fail = code => Object.assign(new Error(code), { code });
const rid = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
const code = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const mine = new Set();
addEventListener('pagehide', () => mine.forEach(off => off()));
const pause = () => new Promise(r => setTimeout(r, 80));
const org = oid => { const o = D.orgs[oid]; if (!o) throw fail('not-found'); return o; };
const uid = () => user()?.uid || '';
const reads = o => o.data.admins?.includes(uid()) || o.data.viewers?.includes(uid()) || !!o.members[uid()];
const admin = oid => { const o = org(oid); if (!o.data.admins.includes(uid())) throw fail('permission-denied'); return o; };
const changed = oid => S.emit(oid);

export async function init() {}
export const user = () => D.auth[ROLE] || null;
export const isManager = () => !!user() && !user().isAnonymous;
export const email = () => user()?.email || '';
const login = async () => { await pause(); D.auth[ROLE] = S.USERS[ROLE]; return { user: user() }; };
export const signUp = login;
export const signIn = login;
export const reset = async () => {};
export const signOut = async () => { D.auth[ROLE] = null; };
export async function anon() { if (!user()) D.auth[ROLE] = { uid: 'demo-anon-' + ROLE, email: '', isAnonymous: true }; }
export const newId = () => Date.now().toString(36) + rid(8);

export async function createOrg(o, owned = false) {
  await pause();
  const oid = rid(16), now = Date.now(), mk = code(), me = uid();
  D.orgs[oid] = { data: S.own({ ...o, admins: [me], ...(owned ? { owner: me, viewers: [me] } : {}), nt: 'gan' + rid(24), createdAt: now, u: now }), keys: S.own({ tk: rid(24), mk, vk: rid(24), pc: {} }), members: {}, trips: {} };
  D.codes[mk] = { oid };
  return oid;
}
export async function saveOrg(oid, o) {
  const p = admin(oid);
  if (p.data.owner && p.data.owner !== uid() && 'logo' in o && o.logo !== (p.data.logo || '')) throw fail('permission-denied');
  Object.assign(p.data, S.own(o), { u: Date.now() });
  changed(oid);
}
export async function getKeys(oid) { return structuredClone(admin(oid).keys); }
export async function newKey(oid, which) {
  const p = admin(oid);
  if (which !== 'mk') { p.keys[which] = rid(24); return; }
  const old = p.keys.mk, mk = code();
  p.keys.mk = mk; D.codes[mk] = { oid }; delete D.codes[old];
  return mk;
}
export async function joinCode(c) {
  await pause();
  const x = D.codes[c];
  if (!x) throw fail('not-found');
  await join(x.oid, c, 'manager');
  return { oid: x.oid, ...structuredClone(org(x.oid).data) };
}
export async function teacherCodes(oid, names) {
  const p = admin(oid), pc = p.keys.pc, of = new Map(Object.entries(pc).map(([c, n]) => [n, c]));
  const gone = Object.keys(pc).filter(c => !names.includes(pc[c])), made = names.filter(n => !of.has(n)).map(n => [code().slice(0, 8), n]);
  for (const c of gone) {
    delete pc[c]; delete D.tcodes[c];
    for (const [u, m] of Object.entries(p.members)) if (m.key === c) delete p.members[u];
  }
  for (const [c, n] of made) { pc[c] = n; of.set(n, c); D.tcodes[c] = { oid, n }; }
  if (gone.length) { p.data.u = Date.now(); changed(oid); }
  return names.map(n => [n, of.get(n)]);
}
export async function placeOfTeacherCode(c) { await pause(); const x = D.tcodes[c]; if (!x) throw fail('not-found'); return { ...x }; }
export const teacherOfCode = async (oid, c) => D.tcodes[c]?.oid === oid ? D.tcodes[c].n || '' : '';
export async function sharedPhones(oid) { return Object.values(admin(oid).members).filter(m => m.role === 'teacher' && !('n' in m)).length; }
export async function joinedTeachers(oid) { return [...new Set(Object.values(admin(oid).members).filter(m => m.role === 'teacher' && m.n).map(m => m.n))]; }
export async function kickTeachers(oid) {
  const p = admin(oid);
  if (p.keys.tc) delete D.tcodes[p.keys.tc];
  p.keys.tk = rid(24); delete p.keys.tc;
  for (const [u, m] of Object.entries(p.members)) if (m.role === 'teacher' && !('n' in m)) delete p.members[u];
  p.data.u = Date.now(); changed(oid);
}
export async function dropManagers(oid) {
  const p = admin(oid), mk = code();
  delete D.codes[p.keys.mk]; p.keys.mk = mk; D.codes[mk] = { oid };
  for (const [u, m] of Object.entries(p.members)) if (m.role === 'manager') delete p.members[u];
  Object.assign(p.data, { admins: [uid()], mph: '', u: Date.now() });
  changed(oid);
  return mk;
}
export function watchOrg(oid, cb, err) {
  const off = S.listen({ oid, fire() { const o = D.orgs[oid]; if (!o) return cb(null); if (!reads(o)) return err?.(fail('permission-denied')); cb(structuredClone(o.data)); } });
  mine.add(off);
  return off;
}
const list = test => Object.entries(D.orgs).filter(([, o]) => test(o.data)).map(([oid, o]) => ({ oid, ...structuredClone(o.data) }));
export async function myOrgs() { await pause(); return list(o => o.admins?.includes(uid())); }
export async function viewOrgs() { await pause(); return list(o => o.viewers?.includes(uid())); }
export async function join(oid, key, role, n = '') {
  const p = org(oid), k = p.keys;
  const ok = role === 'manager' ? key === k.mk : role === 'viewer' ? key === k.vk : key === k.tk || key === k.tc || (!!n && k.pc[key] === n);
  if (!ok) throw fail('permission-denied');
  p.members[uid()] = S.own({ role, key, at: Date.now(), ...(n ? { n } : {}) });
  const l = { manager: 'admins', viewer: 'viewers' }[role];
  if (l && !p.data[l].includes(uid())) { p.data[l] = [...p.data[l], uid()]; changed(oid); }
}
export async function putTrip(oid, tid, t) { const p = org(oid); if (!reads(p)) throw fail('permission-denied'); p.trips[tid] = S.own(t); changed(oid); }
export async function patchTrip(oid, tid, x) { const p = org(oid); if (!p.trips[tid]) throw fail('not-found'); Object.assign(p.trips[tid], S.own(x)); changed(oid); }
export function watchTrips(oid, since, cb, err) {
  const off = S.listen({ oid, fire() {
    const o = D.orgs[oid]; if (!o || !reads(o)) return err?.(fail('permission-denied'));
    cb(Object.entries(o.trips).filter(([, t]) => t.status === 'out' || t.start >= since).map(([id, t]) => ({ id, ...structuredClone(t) })));
  } });
  mine.add(off);
  return off;
}
// the boards' map: a phone writes only where its own open trip is; a teacher's phone never reads them
const sees = o => o.data.admins?.includes(uid()) || o.data.viewers?.includes(uid());
export async function putLoc(oid, tid, l) { const p = org(oid), t = p.trips[tid]; if (!t || t.status !== 'out') throw fail('permission-denied'); (p.locs ||= {})[tid] = S.own(l); S.emit('loc:' + oid); }
export async function dropLoc(oid, tid) { const p = org(oid); if (p.locs?.[tid]) { delete p.locs[tid]; S.emit('loc:' + oid); } }
export function watchLocs(oid, cb, err) {
  const off = S.listen({ oid: 'loc:' + oid, fire() {
    const o = D.orgs[oid]; if (!o || !sees(o)) return err?.(fail('permission-denied'));
    cb(Object.entries(o.locs || {}).map(([id, l]) => ({ id, ...structuredClone(l) })));
  } });
  mine.add(off);
  return off;
}
const writes = o => o.data.admins?.includes(uid()) || o.members[uid()]?.role === 'teacher';
export async function putRoster(oid, gid, r) { const p = org(oid); if (!writes(p)) throw fail('permission-denied'); (p.rosters ||= {})[gid] = S.own(r); S.emit('att:' + oid); }
export function watchRosters(oid, cb, err) {
  const off = S.listen({ oid: 'att:' + oid, fire() {
    const o = D.orgs[oid]; if (!o || !writes(o)) return err?.(fail('permission-denied'));
    cb(Object.entries(o.rosters || {}).map(([id, r]) => ({ id, ...structuredClone(r) })));
  } });
  mine.add(off);
  return off;
}
export async function putAttendance(oid, aid, a) { const p = org(oid); if (!writes(p)) throw fail('permission-denied'); (p.attendance ||= {})[aid] = S.own(a); S.emit('att:' + oid); }
export async function mergeAttendance(oid, aid, gid, fn) {
  const p = org(oid); if (!writes(p)) throw fail('permission-denied');
  const cur = p.attendance?.[aid] ? structuredClone(p.attendance[aid]) : null;
  const ros = p.rosters?.[gid] ? structuredClone(p.rosters[gid]) : null;
  const next = fn(cur, ros);
  (p.attendance ||= {})[aid] = S.own(next);
  S.emit('att:' + oid);
  return next;
}
export function watchAttendance(oid, day, cb, err) {
  const off = S.listen({ oid: 'att:' + oid, fire() {
    const o = D.orgs[oid]; if (!o || !writes(o)) return err?.(fail('permission-denied'));
    cb(Object.entries(o.attendance || {}).filter(([, a]) => a.day === day).map(([id, a]) => ({ id, ...structuredClone(a) })));
  } });
  mine.add(off);
  return off;
}
export async function getAttendance(oid, day) {
  const o = org(oid); if (!writes(o)) throw fail('permission-denied');
  return Object.entries(o.attendance || {}).filter(([, a]) => a.day === day).map(([id, a]) => ({ id, ...structuredClone(a) }));
}
export async function openTrips(oid) {
  const o = org(oid); if (!reads(o)) throw fail('permission-denied');
  return Object.entries(o.trips).filter(([, t]) => t.status === 'out').map(([id, t]) => ({ id, ...structuredClone(t) }));
}
export async function myOpenTrip(oid) {
  const list = (await openTrips(oid)).filter(t => t.uid === uid()).sort((a, b) => b.start - a.start);
  return list[0] || null;
}
export async function putPing(oid, pid, p) {
  const o = org(oid); if (!sees(o)) throw fail('permission-denied');
  const t = o.trips[p.tripId]; if (!t || t.status !== 'out') throw fail('permission-denied');
  (o.pings ||= {})[pid] = S.own(p);
  S.emit('ping:' + oid);
}
export function watchPings(oid, cb, err) {
  const off = S.listen({ oid: 'ping:' + oid, fire() {
    const o = D.orgs[oid]; if (!o || !reads(o)) return err?.(fail('permission-denied'));
    cb(Object.entries(o.pings || {}).map(([id, p]) => ({ id, ...structuredClone(p) })));
  } });
  mine.add(off);
  return off;
}
export function watchPing(oid, pid, cb, err) {
  const off = S.listen({ oid: 'ping:' + oid, fire() {
    const o = D.orgs[oid]; if (!o || !reads(o)) return err?.(fail('permission-denied'));
    const p = o.pings?.[pid];
    cb(p ? { id: pid, ...structuredClone(p) } : null);
  } });
  mine.add(off);
  return off;
}
export async function monthTrips(oid, month) {
  await pause();
  const o = org(oid); if (!reads(o)) throw fail('permission-denied');
  return Object.entries(o.trips).filter(([, t]) => t.month === month).map(([id, t]) => ({ id, ...structuredClone(t) }));
}
export async function getOfficerProfile() {
  const u = uid();
  return u && D.officers[u] ? structuredClone(D.officers[u]) : null;
}
export function watchOfficerProfile(cb) {
  const u = uid();
  const off = S.listen({ oid: 'officer:' + u, fire() { cb(u && D.officers[u] ? structuredClone(D.officers[u]) : null); } });
  mine.add(off);
  return off;
}
export async function saveCouncilLogo(logo, ownedOids = []) {
  const u = uid(), now = Date.now();
  if (!u) throw fail('permission-denied');
  D.officers[u] = S.own({ logo, u: now });
  S.emit('officer:' + u);
  for (const id of new Set(ownedOids.filter(Boolean))) {
    const p = D.orgs[id];
    if (p && p.data.owner === u) { p.data.logo = logo; p.data.u = now; changed(id); }
  }
}
