// Pure unit tests for modular escalation policies (policies.js) using deterministic fake time.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const POL = require('../policies.js');

// Helper: deterministic local timestamp for YYYY-MM-DD HH:MM
const atTime = (y, mo, d, h, m) => new Date(y, mo - 1, d, h, m, 0, 0).getTime();

const ORG_A = {
  oid: 'orga111122223333',
  name: 'מעון השקד',
  nt: 'ganaaaaaaaaaaaaaaaaaaaaaaaa',
  remind: 120,
  groups: [{ n: 'חצב', a: '2–3', t: ['רינה'] }, { n: 'רימון', a: '4–5', t: ['דנה'] }],
  teachers: ['רינה', 'דנה'],
};

const ORG_B = {
  oid: 'orgb444455556666',
  name: 'גן האלון',
  nt: 'ganbbbbbbbbbbbbbbbbbbbbbbbb',
  remind: 120,
  groups: [{ n: 'חצב', a: '2–3', t: ['רינה'] }],
  teachers: ['רינה'],
};

test('default policies match expected defaults and pass validation', () => {
  const defs = POL.defaultPolicies();
  assert.deepEqual(POL.validatePolicies(defs), { ok: true, errors: [] });

  // attendance: 09:00 -> teacher then manager after 30m
  assert.equal(defs.attendance.enabled, true);
  assert.equal(defs.attendance.at, '09:00');
  assert.equal(defs.attendance.steps[0].role, 'teacher');
  assert.equal(defs.attendance.steps[0].after, 0);
  assert.equal(defs.attendance.steps[1].role, 'manager');
  assert.equal(defs.attendance.steps[1].after, 30);

  // stale_gps: threshold 10m, pingCooldown 5m -> teacher (reopen app) then manager then officer
  assert.equal(defs.stale_gps.enabled, true);
  assert.equal(defs.stale_gps.threshold, 10);
  assert.equal(defs.stale_gps.pingCooldown, 5);
  assert.equal(defs.stale_gps.steps[0].role, 'teacher');
  assert.equal(defs.stale_gps.steps[0].after, 0);
  assert.equal(defs.stale_gps.steps[1].role, 'manager');
  assert.equal(defs.stale_gps.steps[2].role, 'officer');
  assert.ok(defs.stale_gps.steps[1].after > defs.stale_gps.steps[0].after);
  assert.ok(defs.stale_gps.steps[2].after > defs.stale_gps.steps[1].after);

  // late_return & fewer_children each have their own escalation
  assert.equal(defs.late_return.enabled, true);
  assert.ok(defs.late_return.steps.length >= 2);
  assert.equal(defs.fewer_children.enabled, true);
  assert.ok(defs.fewer_children.steps.length >= 2);
});

test('validatePolicies rejects invalid shapes, roles, channels, times, and bounds', () => {
  assert.equal(POL.validatePolicies(null).ok, false);
  assert.equal(POL.validatePolicies({ unknown: {} }).ok, false);
  const bad = POL.defaultPolicies();
  bad.attendance.at = '25:99';
  bad.stale_gps.threshold = 0;
  bad.late_return.steps[0].role = 'parent';
  bad.fewer_children.steps[0].channels = ['fax'];
  const res = POL.validatePolicies(bad);
  assert.equal(res.ok, false);
  assert.ok(res.errors.length >= 4, JSON.stringify(res.errors));
});

test('normalizePolicies fills missing/legacy configs safely', () => {
  const n = POL.normalizePolicies(undefined);
  assert.deepEqual(n, POL.defaultPolicies());
  const partial = POL.normalizePolicies({ stale_gps: { enabled: true, threshold: 999, steps: [{ role: 'officer', after: -5, channels: ['ntfy'] }] } });
  assert.equal(partial.stale_gps.threshold, POL.MAX_THRESHOLD_MIN);
  assert.equal(partial.stale_gps.steps[0].after, 0);
  assert.equal(partial.attendance.at, '09:00');
});

test('attendance escalation with fake time: 08:59 silent -> 09:00 teacher -> 09:30 manager, stops when completed', () => {
  const fired = new Set();
  const att = { date: '2026-05-10', completedGroups: ['רימון'] }; // חצב incomplete, רימון done

  // 08:59 - before cutoff
  const r1 = POL.evaluateEscalations({ org: ORG_A, attendance: att, now: atTime(2026, 5, 10, 8, 59), fired });
  assert.equal(r1.due.length, 0);

  // 09:00 - teacher for חצב alerted, רימון skipped, manager not yet
  const r2 = POL.evaluateEscalations({ org: ORG_A, attendance: att, now: atTime(2026, 5, 10, 9, 0), fired });
  assert.equal(r2.due.length, 1);
  assert.equal(r2.due[0].policy, 'attendance');
  assert.equal(r2.due[0].role, 'teacher');
  assert.equal(r2.due[0].grp, 'חצב');
  assert.equal(r2.due[0].tp, POL.topicFor(ORG_A.nt, 'teacher', 'רינה'));
  r2.due.forEach(a => fired.add(a.dedupKey));

  // 09:29 - deduplicated, manager still waiting
  const r3 = POL.evaluateEscalations({ org: ORG_A, attendance: att, now: atTime(2026, 5, 10, 9, 29), fired });
  assert.equal(r3.due.length, 0);

  // 09:30 - escalates to manager
  const r4 = POL.evaluateEscalations({ org: ORG_A, attendance: att, now: atTime(2026, 5, 10, 9, 30), fired });
  assert.equal(r4.due.length, 1);
  assert.equal(r4.due[0].role, 'manager');
  assert.equal(r4.due[0].tp, POL.topicFor(ORG_A.nt, 'manager'));
  r4.due.forEach(a => fired.add(a.dedupKey));

  // 09:35 - if חצב completes attendance (or already fired), nothing more fires
  const r5 = POL.evaluateEscalations({ org: ORG_A, attendance: { date: '2026-05-10', completedGroups: ['רימון', 'חצב'] }, now: atTime(2026, 5, 10, 9, 35), fired: new Set() });
  assert.equal(r5.due.length, 0);
});

test('attendance custom cutoff and delay work dynamically without code changes', () => {
  const custom = POL.defaultPolicies();
  custom.attendance.at = '08:15';
  custom.attendance.steps = [
    { role: 'teacher', after: 0, channels: ['ntfy'] },
    { role: 'manager', after: 10, channels: ['ntfy'] },
    { role: 'officer', after: 20, channels: ['ntfy'] },
  ];
  const att = { date: '2026-05-10', completedGroups: ['רימון'] };
  const fired = new Set();

  const at815 = POL.evaluateEscalations({ org: ORG_A, attendance: att, policies: custom, now: atTime(2026, 5, 10, 8, 15), fired });
  assert.deepEqual(at815.due.map(a => a.role), ['teacher']);
  at815.due.forEach(a => fired.add(a.dedupKey));

  const at825 = POL.evaluateEscalations({ org: ORG_A, attendance: att, policies: custom, now: atTime(2026, 5, 10, 8, 25), fired });
  assert.deepEqual(at825.due.map(a => a.role), ['manager']);
  at825.due.forEach(a => fired.add(a.dedupKey));

  const at835 = POL.evaluateEscalations({ org: ORG_A, attendance: att, policies: custom, now: atTime(2026, 5, 10, 8, 35), fired });
  assert.deepEqual(at835.due.map(a => a.role), ['officer']);
});

test('stale GPS escalation with fake time: teacher at threshold -> manager -> officer, resets on fresh fix', () => {
  const t0 = atTime(2026, 5, 10, 10, 0);
  const trip = { id: 'trip1', by: 'רינה', grp: 'חצב', dest: 'הספרייה', kids: 12, staff: 2, start: t0, r: t0 + 120 * 60000, status: 'out', back: null };
  const loc = { id: 'trip1', lat: 32.7, lng: 35.4, acc: 10, at: t0 + 5 * 60000 }; // fix at 10:05
  const fired = new Set();

  // 10:14 (9m stale) -> silent
  assert.equal(POL.evaluateEscalations({ org: ORG_A, trips: [trip], locs: [loc], now: atTime(2026, 5, 10, 10, 14), fired }).due.length, 0);

  // 10:15 (10m stale) -> specific teacher prompted to reopen/update app
  const rTch = POL.evaluateEscalations({ org: ORG_A, trips: [trip], locs: [loc], now: atTime(2026, 5, 10, 10, 15), fired });
  assert.deepEqual(rTch.due.map(a => a.role), ['teacher']);
  assert.equal(rTch.due[0].tp, POL.topicFor(ORG_A.nt, 'teacher', 'רינה'));
  assert.ok(rTch.due[0].title.includes('לפתוח'));
  rTch.due.forEach(a => fired.add(a.dedupKey));

  // 10:24 (19m stale) -> manager not yet
  assert.equal(POL.evaluateEscalations({ org: ORG_A, trips: [trip], locs: [loc], now: atTime(2026, 5, 10, 10, 24), fired }).due.length, 0);

  // 10:25 (20m stale = 10m threshold + 10m delay) -> manager
  const rMgr = POL.evaluateEscalations({ org: ORG_A, trips: [trip], locs: [loc], now: atTime(2026, 5, 10, 10, 25), fired });
  assert.deepEqual(rMgr.due.map(a => a.role), ['manager']);
  assert.equal(rMgr.due[0].tp, ORG_A.nt + 'm');
  rMgr.due.forEach(a => fired.add(a.dedupKey));

  // 10:34 (29m stale) -> officer not yet
  assert.equal(POL.evaluateEscalations({ org: ORG_A, trips: [trip], locs: [loc], now: atTime(2026, 5, 10, 10, 34), fired }).due.length, 0);

  // 10:35 (30m stale = 10m threshold + 20m delay) -> officer
  const rOff = POL.evaluateEscalations({ org: ORG_A, trips: [trip], locs: [loc], now: atTime(2026, 5, 10, 10, 35), fired });
  assert.deepEqual(rOff.due.map(a => a.role), ['officer']);
  assert.equal(rOff.due[0].tp, ORG_A.nt + 'o');
  rOff.due.forEach(a => fired.add(a.dedupKey));

  // Fresh fix at 10:37 -> silent at 10:40, then goes stale again at 10:47 -> teacher alerted again!
  const freshLoc = { ...loc, at: atTime(2026, 5, 10, 10, 37) };
  assert.equal(POL.evaluateEscalations({ org: ORG_A, trips: [trip], locs: [freshLoc], now: atTime(2026, 5, 10, 10, 40), fired }).due.length, 0);
  const rAgain = POL.evaluateEscalations({ org: ORG_A, trips: [trip], locs: [freshLoc], now: atTime(2026, 5, 10, 10, 47), fired });
  assert.deepEqual(rAgain.due.map(a => a.role), ['teacher']);
});

test('officer manual map ping supports choosing teacher or manager, includes audit and independent anti-spam cooldown', () => {
  const t0 = atTime(2026, 5, 10, 10, 0);
  const trip = { id: 'trip123456', by: 'רינה', grp: 'חצב', dest: 'הספרייה', kids: 12, staff: 2, start: t0, r: t0 + 120 * 60000, status: 'out', back: null };

  // Ping teacher at 10:20
  const pT = POL.planManualPing(ORG_A, trip, 'teacher', null, atTime(2026, 5, 10, 10, 20), 0, 'קב"ט (דני)');
  assert.equal(pT.ok, true);
  assert.equal(pT.pingId, 'trip123456_teacher');
  assert.equal(pT.alert.tp, POL.topicFor(ORG_A.nt, 'teacher', 'רינה'));
  assert.equal(pT.audit.role, 'teacher');
  assert.equal(pT.audit.by, 'קב"ט (דני)');
  assert.equal(pT.audit.at, atTime(2026, 5, 10, 10, 20));
  assert.ok(!/רינה|הספרייה|12/.test(pT.alert.title + ' ' + pT.alert.message), 'no PII in manual teacher ping');

  // Cooldown blocks repeat ping to teacher at 10:24 (< 5m default cooldown)
  const blocked = POL.planManualPing(ORG_A, trip, 'teacher', null, atTime(2026, 5, 10, 10, 24), pT.audit.at, 'קב"ט (דני)');
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'cooldown');
  assert.equal(blocked.retryAfterSec, 60);

  // Manager ping has its own independent cooldown (succeeds immediately at 10:21!)
  const pM = POL.planManualPing(ORG_A, trip, 'manager', null, atTime(2026, 5, 10, 10, 21), 0, 'קב"ט (דני)');
  assert.equal(pM.ok, true);
  assert.equal(pM.pingId, 'trip123456_manager');
  assert.equal(pM.alert.tp, ORG_A.nt + 'm');
  assert.equal(pM.audit.role, 'manager');
  assert.ok(!/רינה|הספרייה|12/.test(pM.alert.title + ' ' + pM.alert.message), 'no PII in manual manager ping');

  // After 5m cooldown (10:25), teacher ping is allowed again
  const allowed = POL.planManualPing(ORG_A, trip, 'teacher', null, atTime(2026, 5, 10, 10, 25), pT.audit.at, 'קב"ט (דני)');
  assert.equal(allowed.ok, true);
});

test('late return and fewer children each have their own escalation and cancellation', () => {
  const t0 = atTime(2026, 5, 10, 10, 0);
  const trip = { id: 'trip2', by: 'רינה', grp: 'חצב', dest: 'הספרייה', kids: 12, staff: 2, start: t0, r: t0 + 60 * 60000, status: 'out', back: null };

  const latePlan = POL.planTripLateAlerts(ORG_A, trip, null, t0);
  assert.deepEqual(latePlan.map(a => a.role), ['teacher', 'manager', 'officer']);
  assert.equal(latePlan[0].at, t0 + 60 * 60000);
  assert.equal(latePlan[1].at, t0 + 75 * 60000);
  assert.equal(latePlan[2].at, t0 + 90 * 60000);
  assert.equal(latePlan[1].title, 'חצב: קבוצה עוד לא חזרה מהטיול');

  const cancels = POL.cancelTripLateAlerts(ORG_A, trip);
  assert.equal(cancels.length, 3);
  assert.deepEqual(cancels.map(c => c.sid), latePlan.map(a => a.sid));

  // Fewer children return
  const shortTrip = { ...trip, status: 'back', back: 10, at: t0 + 50 * 60000 };
  const fewPlan = POL.planFewerChildrenAlerts(ORG_A, shortTrip, null, shortTrip.at);
  assert.deepEqual(fewPlan.map(a => a.role), ['manager', 'officer']);
  assert.equal(fewPlan[0].at, null, 'manager alerted immediately');
  assert.equal(fewPlan[0].title, 'חצב: קבוצה חזרה עם פחות ילדים');
  assert.equal(fewPlan[1].at, shortTrip.at + 5 * 60000, 'officer escalated after 5m');

  // Full return triggers nothing
  assert.equal(POL.planFewerChildrenAlerts(ORG_A, { ...shortTrip, back: 12 }, null, shortTrip.at).length, 0);

  // Disabled policy triggers nothing
  const off = POL.defaultPolicies();
  off.late_return.enabled = false;
  off.fewer_children.enabled = false;
  assert.equal(POL.planTripLateAlerts(ORG_A, trip, off, t0).length, 0);
  assert.equal(POL.planFewerChildrenAlerts(ORG_A, shortTrip, off, shortTrip.at).length, 0);
});

test('tenant isolation and privacy: separate topics/keys per tenant and no PII in alert payloads', () => {
  const t0 = atTime(2026, 5, 10, 10, 0);
  const trip = { id: 'tripX', by: 'רינה', grp: 'חצב', dest: 'הספרייה', kids: 12, staff: 2, start: t0, r: t0 + 60 * 60000, status: 'out', back: null };
  const loc = { id: 'tripX', lat: 32.7, lng: 35.4, acc: 10, at: t0 };
  const att = { date: '2026-05-10', completedGroups: [] };
  const now = atTime(2026, 5, 10, 12, 0);

  const aRes = POL.evaluateEscalations({ org: ORG_A, trips: [trip, { ...trip, id: 'tripY', status: 'back', back: 10, at: t0 + 30 * 60000 }], locs: [loc], attendance: att, now });
  const bRes = POL.evaluateEscalations({ org: ORG_B, trips: [trip, { ...trip, id: 'tripY', status: 'back', back: 10, at: t0 + 30 * 60000 }], locs: [loc], attendance: att, now });

  assert.ok(aRes.due.length >= 6);
  assert.ok(bRes.due.length >= 6);

  const aTopics = new Set(aRes.due.map(x => x.tp));
  const bTopics = new Set(bRes.due.map(x => x.tp));
  for (const tp of aTopics) assert.ok(!bTopics.has(tp), `topic ${tp} must not collide across tenants`);

  const aKeys = new Set(aRes.due.map(x => x.dedupKey));
  const bKeys = new Set(bRes.due.map(x => x.dedupKey));
  for (const k of aKeys) assert.ok(!bKeys.has(k), `dedupKey ${k} must not collide across tenants`);

  // Firing all of ORG_A must not suppress ORG_B
  const bAfterA = POL.evaluateEscalations({ org: ORG_B, trips: [trip], locs: [loc], attendance: att, now, fired: aKeys });
  assert.ok(bAfterA.due.length > 0);

  // Privacy invariant: no teacher name ("רינה"), destination ("הספרייה"), or child count ("12", "10")
  for (const alert of [...aRes.due, ...bRes.due]) {
    const text = (alert.title + ' ' + alert.message).replace(/\d{1,2}:\d{2}/g, '');
    assert.ok(!/רינה|הספרייה|12|10/.test(text), `PII leaked in ${alert.policy}: ${text}`);
  }
});

// Minimal fake-time ntfy broker implementing sequence_id-keyed delayed delivery & DELETE cancellation
function makeFakeNtfyBroker() {
  const pending = new Map(); // `${tp}:${sid}` -> msg
  const delivered = [];
  let postCount = 0, deleteCount = 0;
  return {
    pending,
    delivered,
    stats: () => ({ postCount, deleteCount, pendingCount: pending.size }),
    apply(ops, now) {
      for (const op of ops) {
        const key = `${op.tp}:${op.sid}`;
        if (op.del) { deleteCount++; pending.delete(key); }
        else if (op.at && op.at > now) { postCount++; pending.set(key, { ...op }); }
        else { postCount++; delivered.push({ ...op, deliveredAt: now }); }
      }
    },
    advanceTo(now) {
      const due = [...pending.entries()].filter(([, m]) => m.at <= now).sort((a, b) => a[1].at - b[1].at);
      for (const [k, m] of due) { pending.delete(k); delivered.push({ ...m, deliveredAt: m.at }); }
      return due.map(([, m]) => m);
    },
  };
}

test('dead-man switch stale_gps: fires all stages with NO board open when phone dies', () => {
  const broker = makeFakeNtfyBroker();
  const t0 = atTime(2026, 5, 10, 10, 0);
  const trip = { id: 'deadman1', by: 'רינה', grp: 'חצב', dest: 'הספרייה', kids: 12, staff: 2, start: t0, r: t0 + 120 * 60000, status: 'out', back: null };

  // On trip start, teacher's phone arms stale_gps dead-man's switch (10m threshold + 2.5m throttle compensation = 12.5m)
  const armed = POL.rearmStaleGpsDeadman(ORG_A, trip, t0, null, t0, 0, { force: true });
  assert.equal(armed.armed, true);
  broker.apply(armed.ops, t0);
  assert.equal(broker.pending.size, 3);

  // Phone dies immediately. No manager/officer board is open.
  // Before 10:12:30 -> nothing delivered
  assert.equal(broker.advanceTo(t0 + 12 * 60000 + 29000).length, 0);

  // At 10:12:30 -> teacher alerted to reopen app
  const d1 = broker.advanceTo(t0 + 12 * 60000 + 30000);
  assert.deepEqual(d1.map(m => m.role), ['teacher']);
  assert.equal(d1[0].tp, POL.topicFor(ORG_A.nt, 'teacher', 'רינה'));

  // At 10:22:30 (+10m) -> manager alerted
  const d2 = broker.advanceTo(t0 + 22 * 60000 + 30000);
  assert.deepEqual(d2.map(m => m.role), ['manager']);
  assert.equal(d2[0].tp, ORG_A.nt + 'm');

  // At 10:32:30 (+20m) -> officer alerted
  const d3 = broker.advanceTo(t0 + 32 * 60000 + 30000);
  assert.deepEqual(d3.map(m => m.role), ['officer']);
  assert.equal(d3[0].tp, ORG_A.nt + 'o');
});

test('dead-man switch stale_gps: throttled location updates keep pushing alerts back, and return/cancel deletes them', () => {
  const broker = makeFakeNtfyBroker();
  const t0 = atTime(2026, 5, 10, 10, 0);
  const trip = { id: 'deadman2', by: 'רינה', grp: 'חצב', dest: 'הספרייה', kids: 12, staff: 2, start: t0, r: t0 + 120 * 60000, status: 'out', back: null };

  // Initial arm at 10:00
  let lastRearm = 0;
  let rearmCount = 0;
  const init = POL.rearmStaleGpsDeadman(ORG_A, trip, t0, null, t0, lastRearm, { force: true });
  broker.apply(init.ops, t0);
  lastRearm = init.armedAt;
  rearmCount++;

  // Phone writes location every 60s for 20 minutes (10:01..10:20)
  for (let m = 1; m <= 20; m++) {
    const now = t0 + m * 60000;
    assert.equal(broker.advanceTo(now).length, 0, `no false alarm at minute ${m}`);
    const r = POL.rearmStaleGpsDeadman(ORG_A, trip, now, null, now, lastRearm);
    if (r.armed) {
      broker.apply(r.ops, now);
      lastRearm = r.armedAt;
      rearmCount++;
    }
  }
  // Throttled: 20 minutes of 60s fixes caused <= 8 re-arms (not 21!)
  assert.ok(rearmCount <= 8, `re-arming was throttled (rearmCount=${rearmCount})`);
  assert.equal(broker.delivered.length, 0, 'zero alerts fired while phone kept updating');

  // Return or cancel at 10:21 -> deletes all scheduled stale_gps alerts
  const cancelAt = t0 + 21 * 60000;
  broker.apply(POL.cancelStaleGpsDeadman(ORG_A, trip), cancelAt);
  assert.equal(broker.pending.size, 0);

  // Advance 2 hours -> zero alerts ever fire after return/cancel
  assert.equal(broker.advanceTo(t0 + 140 * 60000).length, 0);
  assert.equal(broker.delivered.length, 0);
});

test('dead-man switch attendance: schedules today+tomorrow idempotently, fires with no board open, and deletes on save', () => {
  const broker = makeFakeNtfyBroker();
  const openAt = atTime(2026, 5, 10, 7, 30);

  // App opened at 07:30 -> schedules today (May 10) + tomorrow (May 11)
  const sched1 = POL.planAttendanceSchedule(ORG_A, null, openAt, { days: 2 });
  assert.ok(sched1.length > 0);
  assert.ok(sched1.some(a => a.date === '2026-05-10'));
  assert.ok(sched1.some(a => a.date === '2026-05-11'));
  for (const a of sched1) assert.ok(a.at - openAt <= POL.NTFY_MAX_DELAY_MS, 'within ntfy max delay');
  broker.apply(sched1, openAt);
  const countAfterFirst = broker.pending.size;

  // Re-opening at 07:45 is idempotent via sequence_id (no duplicate pending alerts)
  const sched2 = POL.planAttendanceSchedule(ORG_A, null, atTime(2026, 5, 10, 7, 45), { days: 2 });
  broker.apply(sched2, atTime(2026, 5, 10, 7, 45));
  assert.equal(broker.pending.size, countAfterFirst);

  // Group חצב saves attendance at 08:30 -> deletes חצב's scheduled alerts for 2026-05-10
  const dels = POL.cancelAttendanceAlerts(ORG_A, 'חצב', '2026-05-10');
  assert.equal(dels.length, 2); // teacher + manager for חצב
  broker.apply(dels, atTime(2026, 5, 10, 8, 30));

  // Nobody has a board open: at 09:00 only רימון teacher fires; at 09:30 only רימון manager fires
  const at900 = broker.advanceTo(atTime(2026, 5, 10, 9, 0));
  assert.deepEqual(at900.map(m => `${m.grp}:${m.role}`), ['רימון:teacher']);
  const at930 = broker.advanceTo(atTime(2026, 5, 10, 9, 30));
  assert.deepEqual(at930.map(m => `${m.grp}:${m.role}`), ['רימון:manager']);
  assert.ok(!broker.delivered.some(m => m.grp === 'חצב'), 'cancelled group received zero alerts');

  // Tomorrow (2026-05-11) alerts are still armed for both groups
  assert.ok([...broker.pending.values()].some(m => m.date === '2026-05-11' && m.grp === 'חצב'));
});

test('no duplicate when a live board is also open: dead-man switch and live-board share exact sequence_ids', () => {
  const t0 = atTime(2026, 5, 10, 8, 0);
  const trip = { id: 'sharedsid1', by: 'רינה', grp: 'חצב', dest: 'הספרייה', kids: 12, staff: 2, start: t0, r: t0 + 180 * 60000, status: 'out', back: null };
  const loc = { id: 'sharedsid1', lat: 32.7, lng: 35.4, acc: 10, at: t0 };

  const gpsDeadman = POL.planStaleGpsDeadman(ORG_A, trip, t0, null, t0);
  const attDeadman = POL.planAttendanceSchedule(ORG_A, null, t0, { days: 1 });
  const armedSids = new Set([...gpsDeadman.map(a => a.sid), ...attDeadman.map(a => a.sid)]);

  // Live board evaluates at 09:35 (all stale_gps & attendance stages would be due)
  const evalTime = atTime(2026, 5, 10, 9, 35);
  const liveAll = POL.evaluateEscalations({ org: ORG_A, trips: [trip], locs: [loc], attendance: { date: '2026-05-10', completedGroups: [] }, now: evalTime });
  const gpsLiveSids = liveAll.all.filter(a => a.policy === 'stale_gps').map(a => a.sid);
  const attLiveSids = liveAll.all.filter(a => a.policy === 'attendance').map(a => a.sid);
  assert.deepEqual(gpsLiveSids, gpsDeadman.map(a => a.sid), 'stale_gps shares exact sequence_ids');
  assert.deepEqual(new Set(attLiveSids), new Set(attDeadman.map(a => a.sid)), 'attendance shares exact sequence_ids');

  // With armedSids present, live board produces ZERO duplicate ntfy sends
  const liveDedup = POL.evaluateEscalations({ org: ORG_A, trips: [trip], locs: [loc], attendance: { date: '2026-05-10', completedGroups: [] }, now: evalTime, armedSids });
  assert.equal(liveDedup.due.filter(a => a.policy === 'stale_gps' || a.policy === 'attendance').length, 0);
});

test('generic cancel helpers delete orphaned alerts after policy steps are edited or disabled', () => {
  const broker = makeFakeNtfyBroker();
  const t0 = atTime(2026, 5, 10, 8, 0);
  const trip = { id: 'orphan1', by: 'רינה', grp: 'חצב', dest: 'הפארק', kids: 10, staff: 2, start: t0, r: t0 + 120 * 60000, status: 'out', back: null };

  // Arm with 3-step policies
  const oldPol = POL.defaultPolicies();
  oldPol.late_return.steps = [
    { role: 'teacher', after: 10, channels: ['ntfy'] },
    { role: 'manager', after: 20, channels: ['ntfy'] },
    { role: 'officer', after: 30, channels: ['ntfy'] },
  ];
  const armedLate = POL.planTripLateAlerts(ORG_A, trip, oldPol, t0);
  const armedGps = POL.planStaleGpsDeadman(ORG_A, trip, t0, oldPol, t0);
  const armedAtt = POL.planAttendanceSchedule(ORG_A, oldPol, t0, { days: 1 });
  broker.apply([...armedLate, ...armedGps, ...armedAtt], t0);
  assert.ok(broker.pending.size >= 8);

  // Now shrink/disable policies
  const shrunkPol = POL.defaultPolicies();
  shrunkPol.late_return.enabled = false;
  shrunkPol.late_return.steps = [{ role: 'teacher', after: 15, channels: ['ntfy'] }];
  shrunkPol.stale_gps.enabled = false;
  shrunkPol.stale_gps.steps = [{ role: 'teacher', after: 10, channels: ['ntfy'] }];
  shrunkPol.attendance.enabled = false;
  shrunkPol.attendance.steps = [{ role: 'manager', after: 0, channels: ['ntfy'] }];

  const armedList = [...armedLate, ...armedGps, ...armedAtt].map(a => ({ sid: a.sid, tp: a.tp }));
  const dels = [
    ...POL.cancelTripLateAlerts(ORG_A, trip, shrunkPol, { all: true, armed: armedList }),
    ...POL.cancelStaleGpsDeadman(ORG_A, trip, shrunkPol, { all: true, armed: armedList }),
    ...POL.cancelAttendanceAlerts(ORG_A, '', '2026-05-10', shrunkPol, { all: true, armed: armedList }),
  ];
  broker.apply(dels, atTime(2026, 5, 10, 8, 5));
  assert.equal(broker.pending.size, 0, 'all previously armed alerts deleted even after policy shrink/disable');

  // Default unnamed group skipped when completedByDate contains ''
  const singleOrg = { oid: 'orgsingle1', name: 'גן אחד', nt: 'single-nt', groups: [], teachers: ['רינה'] };
  const skipped = POL.planAttendanceSchedule(singleOrg, null, t0, { days: 1, completedByDate: { '2026-05-10': [''] } });
  assert.equal(skipped.length, 0, 'completed unnamed default group is not re-armed');
});
