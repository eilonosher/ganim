// The live demo's database: fictional places and trips kept in the memory of demo.html, shared by its three phones.
// Nothing here reaches the real database, and reset() starts over.
const rid = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
const code = (n = 12) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const monthOf = ms => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
const tripId = () => Date.now().toString(36) + rid(8);
export const USERS = {
  k: { uid: 'demo-kabat', email: 'kabat@moatza.example', isAnonymous: false },
  m: { uid: 'demo-dana', email: 'dana@shaked.example', isAnonymous: false },
  t: { uid: 'demo-rina', email: '', isAnonymous: true },
};
export const MAIN = 'demoshaked0000000';
const K = USERS.k.uid, KPHONE = '972501234567', MPHONE = '972543332211';
const NAMES = ['הרימון', 'החצב', 'הכלנית', 'האלון', 'התאנה', 'הזית', 'הדקל', 'הנרקיס', 'הרקפת', 'הברוש', 'האורן', 'הגפן', 'התמר', 'החרוב', 'הלוטוס', 'הסחלב', 'הצבעוני', 'הדובדבן', 'האגס', 'התפוח', 'הנורית', 'החמנייה', 'הדפנה', 'הערבה', 'השיטה', 'הצאלון', 'הלימון', 'האקליפטוס', 'הכרמל'];
const CLS = [['פרפרים', '2–3'], ['דבורים', '3–4'], ['צבים', '4–5'], ['ינשופים', '5–6']];
const DESTS = ['הספרייה', 'הגן הבוטני', 'חורשת האקליפטוס', 'מגרש המשחקים', 'חוות החיות', 'המתנ"ס', 'פארק השכונה', 'גן הפסלים'];
const TN = ['מיכל', 'נועה', 'שירה', 'דנה', 'יעל', 'אורית', 'הדס', 'רותם'];

// a made-up council on a real map (the Lower Galilee): every place has a spot, every trip walks away from it
const C0 = [32.6995, 35.4465];
const hash = x => [...String(x)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
export function home(oid) {
  if (!oid || oid === MAIN) return C0;
  const h = hash(oid), a = (h % 360) * Math.PI / 180, r = 0.012 + (h % 97) / 97 * 0.05;
  return [C0[0] + r * Math.sin(a) * 0.85, C0[1] + r * Math.cos(a)];
}
// where a group is, so many minutes into its trip: along a gentle curve, up to about a kilometre away
export function walk(oid, tid, start, now = Date.now(), fast = 1) {
  const [la, ln] = home(oid), h = hash(tid), a = (h % 360) * Math.PI / 180;
  const m = Math.min(1100, Math.max(0, now - start) / 60000 * 55 * fast), k = m / 111000;
  const bend = Math.sin(m / 260) * 0.0016;
  return [la + k * Math.sin(a) + bend * Math.cos(a), ln + (k * Math.cos(a) - bend * Math.sin(a)) / 0.84];
}
const spot = (p, oid, id, t, now, ago = 3) => { const [lat, lng] = walk(oid, id, t.start, now - ago * 60000); (p.locs ||= {})[id] = { lat, lng, acc: 12 + hash(id) % 20, at: now - ago * 60000, uid: t.uid }; };
export const db = { orgs: {}, codes: {}, tcodes: {}, officers: {}, subs: new Set(), auth: {} };

function place(oid, o, now) {
  const mk = code();
  db.orgs[oid] = { data: { ch: '', remind: 120, mph: '', ...o, owner: K, viewers: [K], admins: [K, ...(o.admins || [])], nt: 'gan' + rid(24), createdAt: now, u: now }, keys: { tk: rid(24), mk, vk: rid(24), pc: {} }, members: {}, trips: {} };
  db.codes[mk] = { oid };
  return db.orgs[oid];
}
function history(p, groups, teachers, i, now) {
  const put = o => { const id = tripId() + Object.keys(p.trips).length; const t = p.trips[id] = { by: '', grp: '', age: '', dest: '', kids: 12, staff: 2, eta: null, uid: 'demo-x', month: monthOf(o.start), back: null, ...o }; return [id, t]; };
  groups.forEach((g, k) => {
    const base = { by: teachers[k % teachers.length], grp: g.n, age: g.a, staff: 2 + ((i + k) % 2) };
    for (let d = 1; d <= 26; d++) {
      if ((i + k + d) % 3) continue;
      const day = new Date(now - d * 86400000); if (day.getDay() === 6) continue;
      const s = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 8 + ((i + k + d) % 4), ((i + d) % 4) * 15).getTime();
      const kids = 9 + ((i + k + d) % 13), late = (i + k + d) % 11 === 0, short = (i * 3 + k + d) % 37 === 0;
      put({ ...base, dest: DESTS[(i + k + d) % DESTS.length], kids, start: s, r: s + 7200000, status: 'back', back: short ? kids - 1 : kids, at: s + (late ? 8400000 : 5400000 + ((k + d) % 5) * 300000) });
    }
  });
  return put;
}
// guided: everyone signed out and no place yet, the presenter builds it all; the council comes in later by addCouncil()
export function reset(guided = false) {
  for (const s of db.subs) s.dead = true;
  db.subs.clear(); db.orgs = {}; db.codes = {}; db.tcodes = {}; db.officers = {};
  db.auth = guided ? {} : { k: USERS.k, m: USERS.m, t: USERS.t };
  const now = Date.now();
  if (!guided) {
    // the place the presenter plays with: Dana manages it, Rina reports from it
    const groups = [{ n: 'בוגרים', a: '2–3' }, { n: 'פעוטון', a: '1–2' }, { n: 'תינוקייה', a: '0–1' }], teachers = ['רינה', 'מיכל', 'נועה'];
    const p = place(MAIN, { name: 'מעון השקד', phone: KPHONE, emergency: KPHONE, mph: MPHONE, groups, teachers, admins: [USERS.m.uid] }, now);
    for (const n of teachers) { const c = code(8); p.keys.pc[c] = n; db.tcodes[c] = { oid: MAIN, n }; if (n === 'רינה') p.members[USERS.t.uid] = { role: 'teacher', key: c, at: now, n }; }
    p.members[USERS.m.uid] = { role: 'manager', key: p.keys.mk, at: now };
    const put = history(p, groups, teachers, 0, now);
    const [nid, nt] = put({ by: 'נועה', grp: 'תינוקייה', age: '0–1', dest: 'חוות החיות', kids: 18, staff: 3, start: now - 40 * 60000, r: now + 80 * 60000, status: 'out', at: now - 40 * 60000 });
    spot(p, MAIN, nid, nt, now, 1);
    addCouncil(now);
  }
  return db;
}
// the rest of the council: 29 places the officer opened, with a month of trips
export function addCouncil(now = Date.now()) {
  NAMES.forEach((nm, j) => {
    const i = j + 1, oid = 'demoplace' + String(i).padStart(8, '0');
    if (db.orgs[oid]) return;
    const gs = CLS.slice(0, 3 + (i % 2)).map(([n, a]) => ({ n, a })), ts = gs.map((g, k) => TN[(i + k) % TN.length]);
    const q = place(oid, { name: (i % 3 ? 'גן ' : 'מעון ') + nm, phone: KPHONE, emergency: KPHONE, mph: '9725' + String(20000000 + i * 1234567).slice(0, 8), groups: gs, teachers: ts }, now);
    const put = history(q, gs, ts, i, now);
    gs.forEach((g, k) => {
      const r = (i * 7 + k * 3) % 10, base = { by: ts[k], grp: g.n, age: g.a, kids: 10 + ((i + k) % 12), staff: 2, dest: DESTS[(i + k) % DESTS.length] };
      // most open trips send where they are; one phone went quiet a while ago, and one never shared its place
      if (r < 3) { const [id, t] = put({ ...base, start: now - (30 + r * 15) * 60000, r: now + (90 - r * 15) * 60000, status: 'out', at: now - 50 * 60000 }); if ((i + k) % 9 !== 4) spot(q, oid, id, t, now, i % 8 === 3 ? 24 : 1 + (i + k) % 4); }
      if (r === 3 && i % 5 === 0) { const [id, t] = put({ ...base, start: now - 150 * 60000, r: now - 30 * 60000, status: 'out', at: now - 150 * 60000 }); spot(q, oid, id, t, now, 2); }
      if (r === 4) { const s = now - 4 * 3600000; put({ ...base, start: s, r: s + 7200000, status: 'back', back: base.kids, at: s + 6000000 }); }
    });
    if (i === 7) { const s = now - 150 * 60000; put({ by: ts[0], grp: gs[0].n, age: gs[0].a, dest: 'הגן הבוטני', kids: 14, staff: 2, start: s, r: s + 7200000, status: 'back', back: 13, at: now - 25 * 60000 }); }
  });
}
// the newest open trip of the main place is made late, as if two hours went by
export function makeLate(oid = MAIN) {
  const p = db.orgs[oid], now = Date.now();
  if (!p) return {};
  let [id, t] = Object.entries(p.trips).filter(([, t]) => t.status === 'out').sort((a, b) => b[1].start - a[1].start)[0] || [];
  if (!t) { id = tripId(); t = p.trips[id] = { by: 'מיכל', grp: 'פעוטון', age: '1–2', dest: 'פארק השכונה', kids: 16, staff: 2, eta: null, uid: 'demo-x', back: null, status: 'out', month: monthOf(now) }; }
  Object.assign(t, { start: now - 135 * 60000, eta: null, r: now - 15 * 60000, at: now - 135 * 60000 });
  return { id, t: structuredClone(t) };
}
// a phone that was reloaded or closed stops listening
const fire = s => { if (s.dead) return; try { s.fire(); } catch { s.dead = true; db.subs.delete(s); } };
export function emit(oid) { for (const s of [...db.subs]) if (s.oid === oid) setTimeout(() => fire(s), 120); }
export function listen(s) { db.subs.add(s); setTimeout(() => fire(s), 60); return () => { s.dead = true; db.subs.delete(s); }; }
// what a phone writes is copied here, so it outlives the phone's page
export const own = x => structuredClone(x);
