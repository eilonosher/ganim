// Modular, data-driven escalation policies for ganim.
// Pure and deterministic: every time-dependent function accepts an explicit `now` timestamp
// so it can be tested reliably with fake time in Node and in the browser.
// Privacy rule: alert titles and messages go through a public relay (ntfy) and must NEVER
// contain teacher names, destinations, or child counts.
(function (root) {
  'use strict';

  const ROLES = ['teacher', 'manager', 'officer'];
  const ROLE_LABELS = { teacher: 'גננת', manager: 'מנהלת', officer: 'קב"ט' };
  const CHANNELS = ['ntfy', 'browser'];
  const CHANNEL_LABELS = { ntfy: 'התראת דחיפה', browser: 'דפדפן' };
  const POLICY_ORDER = ['attendance', 'stale_gps', 'late_return', 'fewer_children'];
  const MAX_STEPS = 5;
  const MAX_AFTER_MIN = 1440;
  const MIN_THRESHOLD_MIN = 1;
  const MAX_THRESHOLD_MIN = 240;
  const MIN_COOLDOWN_MIN = 1;
  const MAX_COOLDOWN_MIN = 120;
  const STALE_REARM_MS = 150000; // 2.5 min throttle for ntfy dead-man's switch re-arming
  const NTFY_MAX_DELAY_MS = 70 * 3600 * 1000; // safely within ntfy.sh 3-day scheduled delivery limit

  const POLICY_META = {
    attendance: {
      id: 'attendance',
      label: 'נוכחות שלא הושלמה',
      desc: 'התראה כשנוכחות הבוקר לא הושלמה עד שעת היעד',
      hasCutoff: true,
      hasThreshold: false,
      hasPingCooldown: false,
    },
    stale_gps: {
      id: 'stale_gps',
      label: 'מיקום GPS לא מתעדכן',
      desc: 'התראה לגננת לפתוח את האפליקציה, ואז הסלמה למנהלת ולקב"ט',
      hasCutoff: false,
      hasThreshold: true,
      hasPingCooldown: true,
    },
    late_return: {
      id: 'late_return',
      label: 'איחור בחזרה מטיול',
      desc: 'הסלמה כשקבוצה לא מסמנת חזרה בזמן המשוער',
      hasCutoff: false,
      hasThreshold: false,
      hasPingCooldown: false,
    },
    fewer_children: {
      id: 'fewer_children',
      label: 'חזרה עם פחות ילדים',
      desc: 'הסלמה מיידית כשמספר הילדים שחזרו קטן ממספר הילדים שיצאו',
      hasCutoff: false,
      hasThreshold: false,
      hasPingCooldown: false,
    },
  };

  function defaultPolicies() {
    return {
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
  }

  const isPlainObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const isValidHHMM = s => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
  const clampInt = (v, min, max, fallback) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  };

  function normalizeStep(raw) {
    if (!isPlainObj(raw)) return null;
    const role = ROLES.includes(raw.role) ? raw.role : 'manager';
    const after = clampInt(raw.after, 0, MAX_AFTER_MIN, 0);
    const rawCh = Array.isArray(raw.channels) ? raw.channels.filter(c => CHANNELS.includes(c)) : [];
    const channels = [...new Set(rawCh.length ? rawCh : ['ntfy', 'browser'])];
    return { role, after, channels };
  }

  function normalizeRule(id, raw, def) {
    if (!isPlainObj(raw)) return structuredClone(def);
    const out = {
      enabled: typeof raw.enabled === 'boolean' ? raw.enabled : def.enabled,
      steps: Array.isArray(raw.steps)
        ? raw.steps.slice(0, MAX_STEPS).map(normalizeStep).filter(Boolean)
        : structuredClone(def.steps),
    };
    if (POLICY_META[id].hasCutoff) out.at = isValidHHMM(raw.at) ? raw.at : def.at;
    if (POLICY_META[id].hasThreshold) out.threshold = clampInt(raw.threshold, MIN_THRESHOLD_MIN, MAX_THRESHOLD_MIN, def.threshold);
    if (POLICY_META[id].hasPingCooldown) out.pingCooldown = clampInt(raw.pingCooldown, MIN_COOLDOWN_MIN, MAX_COOLDOWN_MIN, def.pingCooldown);
    return out;
  }

  function normalizePolicies(raw) {
    const defs = defaultPolicies();
    if (!isPlainObj(raw)) return defs;
    const out = { v: 1 };
    for (const id of POLICY_ORDER) out[id] = normalizeRule(id, raw[id], defs[id]);
    return out;
  }

  function validatePolicies(raw) {
    const errors = [];
    if (!isPlainObj(raw)) return { ok: false, errors: ['policies must be an object'] };
    const allowedTop = new Set(['v', ...POLICY_ORDER]);
    for (const k of Object.keys(raw)) {
      if (!allowedTop.has(k)) errors.push(`unknown policy key: ${k}`);
    }
    if ('v' in raw && raw.v !== 1) errors.push('unsupported policy version');
    for (const id of POLICY_ORDER) {
      if (!(id in raw)) continue;
      const r = raw[id];
      if (!isPlainObj(r)) { errors.push(`${id}: must be an object`); continue; }
      const allowedRule = new Set([
        'enabled',
        'steps',
        ...(POLICY_META[id].hasCutoff ? ['at'] : []),
        ...(POLICY_META[id].hasThreshold ? ['threshold'] : []),
        ...(POLICY_META[id].hasPingCooldown ? ['pingCooldown'] : []),
      ]);
      for (const k of Object.keys(r)) {
        if (!allowedRule.has(k)) errors.push(`${id}: unknown field ${k}`);
      }
      if (typeof r.enabled !== 'boolean') errors.push(`${id}.enabled: must be boolean`);
      if (POLICY_META[id].hasCutoff && !isValidHHMM(r.at)) errors.push(`${id}.at: must be HH:MM`);
      if (POLICY_META[id].hasThreshold && (!Number.isInteger(r.threshold) || r.threshold < MIN_THRESHOLD_MIN || r.threshold > MAX_THRESHOLD_MIN)) {
        errors.push(`${id}.threshold: must be integer ${MIN_THRESHOLD_MIN}-${MAX_THRESHOLD_MIN}`);
      }
      if (POLICY_META[id].hasPingCooldown && 'pingCooldown' in r && (!Number.isInteger(r.pingCooldown) || r.pingCooldown < MIN_COOLDOWN_MIN || r.pingCooldown > MAX_COOLDOWN_MIN)) {
        errors.push(`${id}.pingCooldown: must be integer ${MIN_COOLDOWN_MIN}-${MAX_COOLDOWN_MIN}`);
      }
      if (!Array.isArray(r.steps)) { errors.push(`${id}.steps: must be array`); continue; }
      if (r.steps.length > MAX_STEPS) errors.push(`${id}.steps: max ${MAX_STEPS} steps`);
      r.steps.forEach((s, i) => {
        if (!isPlainObj(s)) { errors.push(`${id}.steps[${i}]: must be object`); return; }
        if (!ROLES.includes(s.role)) errors.push(`${id}.steps[${i}].role: invalid role`);
        if (!Number.isInteger(s.after) || s.after < 0 || s.after > MAX_AFTER_MIN) errors.push(`${id}.steps[${i}].after: must be integer 0-${MAX_AFTER_MIN}`);
        if (!Array.isArray(s.channels) || !s.channels.length || s.channels.some(c => !CHANNELS.includes(c))) {
          errors.push(`${id}.steps[${i}].channels: must be non-empty array of valid channels`);
        }
      });
    }
    return { ok: errors.length === 0, errors };
  }

  // ---------- deterministic time, tenant-safe topic & sequence-id helpers ----------
  const nameKey = n => [...String(n || '')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
  const tripKey = t => String(t.start) + '-' + nameKey(t.by);
  const pad2 = n => String(n).padStart(2, '0');
  const formatHHMM = ms => { const d = new Date(ms); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
  const dateKey = ms => { const d = new Date(ms); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
  function todayAt(now, hhmmStr) {
    const [h, m] = String(hhmmStr || '09:00').split(':').map(Number);
    const d = new Date(now);
    d.setHours(h || 0, m || 0, 0, 0);
    return d.getTime();
  }

  function topicFor(nt, role, teacherName) {
    if (!nt || typeof nt !== 'string') return null;
    if (role === 'teacher') return teacherName ? nt + 'g' + nameKey(teacherName) : null;
    if (role === 'manager') return nt + 'm';
    if (role === 'officer') return nt + 'o';
    return null;
  }

  const POLICY_TAG = { attendance: 'att', stale_gps: 'gps', late_return: 'late', fewer_children: 'few' };
  const orgPrefix = oid => String(oid || 'org').replace(/[^a-z0-9]/gi, '').slice(0, 8) || 'org';
  const stepSid = (oid, policyId, entityId, stepIndex) => `${orgPrefix(oid)}-${POLICY_TAG[policyId] || policyId}-${entityId}-s${stepIndex}`;

  const orgTopic = org => org?.nt || org?.t || '';
  const orgIdOf = org => org?.oid || org?.id || '';
  const remindTimeOf = (trip, org) => trip.r || trip.eta || (trip.start + ((org?.remind || 120) * 60000));

  function staleThresholdMs(policies) {
    return normalizePolicies(policies).stale_gps.threshold * 60000;
  }

  function pingCooldownMs(policies) {
    return normalizePolicies(policies).stale_gps.pingCooldown * 60000;
  }

  function staleRearmThrottleMs(policies) {
    const thMs = staleThresholdMs(policies);
    return Math.min(STALE_REARM_MS, Math.max(30000, Math.floor(thMs / 2)));
  }

  function lateGraceMs(policies) {
    const p = normalizePolicies(policies).late_return;
    const mgr = p.steps.find(s => s.role === 'manager');
    return (mgr ? mgr.after : 15) * 60000;
  }

  // ---------- privacy-safe message builders (no teacher names, destinations, or child counts) ----------
  function buildLateReturnCopy(role, grp, returnAt) {
    if (role === 'teacher') {
      return {
        title: 'עבר זמן החזרה מהטיול',
        message: 'חזרתם? לסמן "חזרנו לגן" באפליקציה',
      };
    }
    return {
      title: `${grp ? grp + ': ' : ''}קבוצה עוד לא חזרה מהטיול`,
      message: `הייתה אמורה לחזור ב-${formatHHMM(returnAt)}. הפרטים באפליקציה`,
    };
  }

  function buildFewerChildrenCopy(grp) {
    return {
      title: `${grp ? grp + ': ' : ''}קבוצה חזרה עם פחות ילדים`,
      message: 'הפרטים באפליקציה. כדאי לבדוק מיד',
    };
  }

  function buildStaleGpsCopy(role, grp, lastFixAt) {
    if (role === 'teacher') {
      return {
        title: 'נא לפתוח את האפליקציה לעדכון מיקום',
        message: 'שידור ה-GPS נעצר — פתחי את האפליקציה כדי לחדש עדכון מיקום',
      };
    }
    return {
      title: `${grp ? grp + ': ' : ''}מיקום GPS לא מתעדכן`,
      message: lastFixAt
        ? `עדכון מיקום אחרון ב-${formatHHMM(lastFixAt)}. הפרטים באפליקציה`
        : 'עוד לא התקבל מיקום מהקבוצה. הפרטים באפליקציה',
    };
  }

  function buildManualPingCopy(role, grp) {
    if (role === 'manager') {
      return {
        title: `${grp ? grp + ': ' : ''}התראה מהקב"ט — מיקום GPS לא מתעדכן`,
        message: 'הקב"ט ביקש לבדוק קבוצה שמיקומה לא מתעדכן. הפרטים באפליקציה',
      };
    }
    return {
      title: 'התראה מהקב"ט — נא לפתוח את האפליקציה',
      message: 'הקב"ט ביקש לחדש שידור GPS — נא לפתוח את האפליקציה כעת',
    };
  }

  function buildAttendanceCopy(role, grp, cutoffStr) {
    if (role === 'teacher') {
      return {
        title: `${grp ? grp + ': ' : ''}נוכחות הבוקר עוד לא הושלמה`,
        message: `עברה שעת היעד (${cutoffStr}). נא להשלים נוכחות באפליקציה`,
      };
    }
    return {
      title: `${grp ? grp + ': ' : ''}נוכחות הבוקר לא הושלמה`,
      message: `לא הושלמה נוכחות מאז ${cutoffStr}. הפרטים באפליקציה`,
    };
  }

  // ---------- policy planners ----------
  function planTripLateAlerts(org, trip, policies, now = Date.now()) {
    const p = normalizePolicies(policies || org?.alerts).late_return;
    const nt = orgTopic(org), oid = orgIdOf(org);
    if (!p.enabled || !trip) return [];
    const baseAt = remindTimeOf(trip, org), tk = tripKey(trip);
    const out = [];
    p.steps.forEach((step, idx) => {
      const tp = topicFor(nt, step.role, trip.by);
      if (!tp && !step.channels.includes('browser')) return;
      const at = baseAt + step.after * 60000;
      const copy = buildLateReturnCopy(step.role, trip.grp || '', baseAt);
      const sid = stepSid(oid, 'late_return', tk, idx);
      out.push({
        oid,
        policy: 'late_return',
        stepIndex: idx,
        role: step.role,
        channels: [...step.channels],
        tp,
        sid,
        at,
        dueAt: at,
        scheduled: true,
        title: copy.title,
        message: copy.message,
        dedupKey: `${oid}:late_return:${tk}:s${idx}`,
        plannedAt: now,
      });
    });
    return out;
  }

  function collectCancelDeletes(base, armed, prefix) {
    const out = [], seen = new Set();
    const add = (tp, sid) => {
      if (!tp || !sid) return;
      const k = `${tp}|${sid}`;
      if (seen.has(k)) return;
      seen.add(k);
      out.push({ tp, sid, del: 1 });
    };
    for (const item of base) add(item.tp, item.sid);
    if (Array.isArray(armed)) {
      for (const item of armed) {
        if (item && item.tp && item.sid && (!prefix || item.sid.startsWith(prefix))) add(item.tp, item.sid);
      }
    }
    return out;
  }

  function cancelTripLateAlerts(org, trip, policies, opts = {}) {
    const p = normalizePolicies(policies || org?.alerts).late_return;
    const nt = orgTopic(org), oid = orgIdOf(org);
    if (!nt || !trip) return [];
    const tk = tripKey(trip);
    const prefix = `${orgPrefix(oid)}-${POLICY_TAG.late_return}-${tk}-`;
    const base = [];
    if (opts && opts.all) {
      for (let idx = 0; idx < MAX_STEPS; idx++) {
        for (const role of ROLES) {
          const tp = topicFor(nt, role, trip.by);
          if (tp) base.push({ tp, sid: stepSid(oid, 'late_return', tk, idx) });
        }
      }
    } else {
      p.steps.forEach((step, idx) => {
        const tp = topicFor(nt, step.role, trip.by);
        if (tp) base.push({ tp, sid: stepSid(oid, 'late_return', tk, idx) });
      });
    }
    return collectCancelDeletes(base, opts?.armed, prefix);
  }

  function planFewerChildrenAlerts(org, trip, policies, now = Date.now()) {
    const p = normalizePolicies(policies || org?.alerts).fewer_children;
    const nt = orgTopic(org), oid = orgIdOf(org);
    if (!p.enabled || !trip || trip.back == null || !(trip.back < trip.kids)) return [];
    const tk = tripKey(trip);
    const copy = buildFewerChildrenCopy(trip.grp || '');
    const out = [];
    p.steps.forEach((step, idx) => {
      const tp = topicFor(nt, step.role, trip.by);
      if (!tp && !step.channels.includes('browser')) return;
      const dueAt = now + step.after * 60000;
      const sid = stepSid(oid, 'fewer_children', tk, idx);
      out.push({
        oid,
        policy: 'fewer_children',
        stepIndex: idx,
        role: step.role,
        channels: [...step.channels],
        tp,
        sid,
        at: step.after > 0 ? dueAt : null,
        dueAt,
        scheduled: step.after > 0,
        title: copy.title,
        message: copy.message,
        dedupKey: `${oid}:fewer_children:${tk}:s${idx}`,
      });
    });
    return out;
  }

  function planStaleGpsAlerts(org, trips, locs, policies, now = Date.now()) {
    const p = normalizePolicies(policies || org?.alerts).stale_gps;
    const nt = orgTopic(org), oid = orgIdOf(org);
    if (!p.enabled) return [];
    const locByTrip = new Map((locs || []).map(l => [l.id, l]));
    const open = (trips || []).filter(t => t && t.status === 'out');
    const out = [];
    for (const t of open) {
      const loc = locByTrip.get(t.id) || null;
      const refAt = loc && typeof loc.at === 'number' ? loc.at : t.start;
      if (!refAt) continue;
      const staleAt = refAt + p.threshold * 60000;
      if (now < staleAt) continue;
      // Share deterministic sequence_id (sid) with planStaleGpsDeadman so live-board fallback never double-sends
      const entityId = String(t.id || tripKey(t));
      p.steps.forEach((step, idx) => {
        const dueAt = staleAt + step.after * 60000;
        if (now < dueAt) return;
        const tp = topicFor(nt, step.role, t.by);
        if (!tp && !step.channels.includes('browser')) return;
        const copy = buildStaleGpsCopy(step.role, t.grp || '', loc ? loc.at : null);
        out.push({
          oid,
          policy: 'stale_gps',
          stepIndex: idx,
          role: step.role,
          channels: [...step.channels],
          tp,
          sid: stepSid(oid, 'stale_gps', entityId, idx),
          at: null,
          dueAt,
          scheduled: false,
          tripId: t.id,
          grp: t.grp || '',
          title: copy.title,
          message: copy.message,
          dedupKey: `${oid}:stale_gps:${entityId}:${refAt}:s${idx}`,
        });
      });
    }
    return out;
  }

  // Dead-man's switch for stale_gps: teacher's phone pre-schedules ntfy delayed alerts relative to last location fix.
  // If the phone dies or stops sending, ntfy delivers every stage even with zero boards open.
  function planStaleGpsDeadman(org, trip, refAt, policies, now = Date.now(), opts = {}) {
    const resolved = normalizePolicies(policies || org?.alerts);
    const p = resolved.stale_gps;
    const nt = orgTopic(org), oid = orgIdOf(org);
    if (!p.enabled || !trip || trip.status !== 'out') return [];
    const baseRef = typeof refAt === 'number' && refAt > 0 ? refAt : (trip.start || now);
    const throttleMs = typeof opts.throttleMs === 'number' ? opts.throttleMs : staleRearmThrottleMs(resolved);
    // Compensate delay by throttleMs so throttled location fixes never trigger a false alarm
    const padMs = opts.compensate === false ? 0 : throttleMs;
    const entityId = String(trip.id || tripKey(trip));
    const staleAt = baseRef + p.threshold * 60000 + padMs;
    const out = [];
    p.steps.forEach((step, idx) => {
      const tp = topicFor(nt, step.role, trip.by);
      if (!tp && !step.channels.includes('browser')) return;
      const dueAt = staleAt + step.after * 60000;
      const copy = buildStaleGpsCopy(step.role, trip.grp || '', typeof refAt === 'number' ? refAt : null);
      out.push({
        oid,
        policy: 'stale_gps',
        stepIndex: idx,
        role: step.role,
        channels: [...step.channels],
        tp,
        sid: stepSid(oid, 'stale_gps', entityId, idx),
        at: dueAt,
        dueAt,
        scheduled: true,
        padMs,
        tripId: trip.id,
        grp: trip.grp || '',
        title: copy.title,
        message: copy.message,
        dedupKey: `${oid}:stale_gps:${entityId}:${baseRef}:s${idx}`,
        plannedAt: now,
      });
    });
    return out;
  }

  function cancelStaleGpsDeadman(org, trip, policies, opts = {}) {
    const p = normalizePolicies(policies || org?.alerts).stale_gps;
    const nt = orgTopic(org), oid = orgIdOf(org);
    if (!nt || !trip) return [];
    const entityId = String(trip.id || tripKey(trip));
    const prefix = `${orgPrefix(oid)}-${POLICY_TAG.stale_gps}-${entityId}-`;
    const base = [];
    if (opts && opts.all) {
      for (let idx = 0; idx < MAX_STEPS; idx++) {
        for (const role of ROLES) {
          const tp = topicFor(nt, role, trip.by);
          if (tp) base.push({ tp, sid: stepSid(oid, 'stale_gps', entityId, idx) });
        }
      }
    } else {
      p.steps.forEach((step, idx) => {
        const tp = topicFor(nt, step.role, trip.by);
        if (tp) base.push({ tp, sid: stepSid(oid, 'stale_gps', entityId, idx) });
      });
    }
    return collectCancelDeletes(base, opts?.armed, prefix);
  }

  function rearmStaleGpsDeadman(org, trip, refAt, policies, now = Date.now(), lastRearmAt = 0, opts = {}) {
    const resolved = normalizePolicies(policies || org?.alerts);
    const throttleMs = typeof opts.throttleMs === 'number' ? opts.throttleMs : staleRearmThrottleMs(resolved);
    if (!opts.force && typeof lastRearmAt === 'number' && lastRearmAt > 0 && (now - lastRearmAt) < throttleMs) {
      return { armed: false, throttled: true, nextRearmAt: lastRearmAt + throttleMs, dels: [], posts: [], ops: [] };
    }
    const dels = cancelStaleGpsDeadman(org, trip, resolved);
    const posts = planStaleGpsDeadman(org, trip, refAt, resolved, now, { ...opts, throttleMs });
    const ntfyPosts = posts.filter(a => a.channels.includes('ntfy') && a.tp);
    return {
      armed: ntfyPosts.length > 0,
      throttled: false,
      armedAt: now,
      nextRearmAt: now + throttleMs,
      throttleMs,
      dels,
      posts,
      ops: [...dels, ...ntfyPosts],
    };
  }

  function planManualPing(org, trip, role, policies, now = Date.now(), lastPingAt = 0, senderLabel = 'קב"ט') {
    const p = normalizePolicies(policies || org?.alerts).stale_gps;
    const nt = orgTopic(org), oid = orgIdOf(org);
    if (role !== 'teacher' && role !== 'manager') return { ok: false, reason: 'invalid_role' };
    if (!trip || trip.status !== 'out' || (role === 'teacher' && !trip.by)) {
      return { ok: false, reason: 'invalid_trip' };
    }
    const cooldownMs = p.pingCooldown * 60000;
    if (typeof lastPingAt === 'number' && lastPingAt > 0 && now - lastPingAt < cooldownMs) {
      const retryAfterMs = cooldownMs - (now - lastPingAt);
      return { ok: false, reason: 'cooldown', retryAfterMs, retryAfterSec: Math.ceil(retryAfterMs / 1000) };
    }
    const tp = topicFor(nt, role, trip.by);
    const copy = buildManualPingCopy(role, trip.grp || '');
    const tid = String(trip.id || tripKey(trip));
    const pingId = `${tid}_${role}`;
    const by = String(senderLabel || 'קב"ט').trim().slice(0, 60) || 'קב"ט';
    return {
      ok: true,
      pingId,
      alert: {
        oid,
        policy: 'stale_gps',
        manual: true,
        role,
        channels: ['ntfy', 'browser'],
        tp,
        sid: stepSid(oid, 'stale_gps', `${tid}-${role[0]}${Math.floor(now / 1000).toString(36)}`, 0),
        at: null,
        dueAt: now,
        scheduled: false,
        tripId: trip.id,
        grp: trip.grp || '',
        title: copy.title,
        message: copy.message,
        dedupKey: `${oid}:manual_ping:${tid}:${role}:${now}`,
      },
      audit: {
        tripId: tid,
        role,
        teacher: String(trip.by || '').slice(0, 40),
        at: now,
        by,
      },
    };
  }

  function planManualTeacherPing(org, trip, policies, now = Date.now(), lastPingAt = 0, senderLabel = 'קב"ט') {
    return planManualPing(org, trip, 'teacher', policies, now, lastPingAt, senderLabel);
  }

  function planAttendanceAlerts(org, attendance, policies, now = Date.now()) {
    const p = normalizePolicies(policies || org?.alerts).attendance;
    const nt = orgTopic(org), oid = orgIdOf(org);
    if (!p.enabled || !attendance) return [];
    const today = dateKey(now);
    const cutoffMs = todayAt(now, p.at);
    if (now < cutoffMs) return [];

    // Check if the whole org completed attendance for today
    if (attendance.date === today && attendance.completed === true) return [];
    const doneGroups = new Set(attendance.date === today && Array.isArray(attendance.completedGroups) ? attendance.completedGroups : []);

    const groups = Array.isArray(org?.groups) && org.groups.length
      ? org.groups.filter(g => g && typeof g.n === 'string' && g.n)
      : [{ n: '', t: Array.isArray(org?.teachers) ? org.teachers : [] }];

    const out = [];
    for (const g of groups) {
      if (g.n && doneGroups.has(g.n)) continue;
      const gKey = g.n ? nameKey(g.n) : 'all';
      const gTeachers = Array.isArray(g.t) && g.t.length ? g.t : (Array.isArray(org?.teachers) ? org.teachers : []);
      p.steps.forEach((step, idx) => {
        const dueAt = cutoffMs + step.after * 60000;
        if (now < dueAt) return;
        const copy = buildAttendanceCopy(step.role, g.n, p.at);
        if (step.role === 'teacher') {
          const targets = gTeachers.length ? gTeachers : [''];
          for (const teacherName of targets) {
            const tp = topicFor(nt, 'teacher', teacherName);
            if (!tp && !step.channels.includes('browser')) continue;
            const tTag = teacherName ? nameKey(teacherName) : 't';
            out.push({
              oid,
              policy: 'attendance',
              stepIndex: idx,
              role: 'teacher',
              channels: [...step.channels],
              tp,
              sid: stepSid(oid, 'attendance', `${today}-${gKey}-${tTag}`, idx),
              at: null,
              dueAt,
              scheduled: false,
              grp: g.n,
              title: copy.title,
              message: copy.message,
              dedupKey: `${oid}:attendance:${today}:${gKey}:${tTag}:s${idx}`,
            });
          }
        } else {
          const tp = topicFor(nt, step.role, '');
          if (!tp && !step.channels.includes('browser')) return;
          out.push({
            oid,
            policy: 'attendance',
            stepIndex: idx,
            role: step.role,
            channels: [...step.channels],
            tp,
            sid: stepSid(oid, 'attendance', `${today}-${gKey}`, idx),
            at: null,
            dueAt,
            scheduled: false,
            grp: g.n,
            title: copy.title,
            message: copy.message,
            dedupKey: `${oid}:attendance:${today}:${gKey}:${step.role}:s${idx}`,
          });
        }
      });
    }
    return out;
  }

  // Pre-schedule attendance dead-man's switch alerts for today + tomorrow (within ntfy max delay),
  // idempotent via deterministic sequence_ids shared with planAttendanceAlerts.
  function planAttendanceSchedule(org, policies, now = Date.now(), { days = 2, completedByDate = null } = {}) {
    const p = normalizePolicies(policies || org?.alerts).attendance;
    const nt = orgTopic(org), oid = orgIdOf(org);
    if (!p.enabled || !nt) return [];
    const groups = Array.isArray(org?.groups) && org.groups.length
      ? org.groups.filter(g => g && typeof g.n === 'string' && g.n)
      : [{ n: '', t: Array.isArray(org?.teachers) ? org.teachers : [] }];
    const out = [];
    for (let d = 0; d < Math.max(1, Math.min(3, days)); d++) {
      const dayMs = now + d * 86400000;
      const dKey = dateKey(dayMs);
      const cutoffMs = todayAt(dayMs, p.at);
      const doneSet = new Set(Array.isArray(completedByDate?.[dKey]) ? completedByDate[dKey] : []);
      for (const g of groups) {
        if (doneSet.has(g.n)) continue;
        const gKey = g.n ? nameKey(g.n) : 'all';
        const gTeachers = Array.isArray(g.t) && g.t.length ? g.t : (Array.isArray(org?.teachers) ? org.teachers : []);
        p.steps.forEach((step, idx) => {
          const dueAt = cutoffMs + step.after * 60000;
          if (dueAt <= now || dueAt - now > NTFY_MAX_DELAY_MS) return;
          if (!step.channels.includes('ntfy')) return;
          const copy = buildAttendanceCopy(step.role, g.n, p.at);
          if (step.role === 'teacher') {
            const targets = gTeachers.length ? gTeachers : [''];
            for (const teacherName of targets) {
              const tp = topicFor(nt, 'teacher', teacherName);
              if (!tp) continue;
              const tTag = teacherName ? nameKey(teacherName) : 't';
              out.push({
                oid,
                policy: 'attendance',
                stepIndex: idx,
                role: 'teacher',
                channels: [...step.channels],
                tp,
                sid: stepSid(oid, 'attendance', `${dKey}-${gKey}-${tTag}`, idx),
                at: dueAt,
                dueAt,
                scheduled: true,
                date: dKey,
                grp: g.n,
                title: copy.title,
                message: copy.message,
                dedupKey: `${oid}:attendance:${dKey}:${gKey}:${tTag}:s${idx}`,
              });
            }
          } else {
            const tp = topicFor(nt, step.role, '');
            if (!tp) return;
            out.push({
              oid,
              policy: 'attendance',
              stepIndex: idx,
              role: step.role,
              channels: [...step.channels],
              tp,
              sid: stepSid(oid, 'attendance', `${dKey}-${gKey}`, idx),
              at: dueAt,
              dueAt,
              scheduled: true,
              date: dKey,
              grp: g.n,
              title: copy.title,
              message: copy.message,
              dedupKey: `${oid}:attendance:${dKey}:${gKey}:${step.role}:s${idx}`,
            });
          }
        });
      }
    }
    return out;
  }

  function cancelAttendanceAlerts(org, groupName, dateStr, policies, opts = {}) {
    const p = normalizePolicies(policies || org?.alerts).attendance;
    const nt = orgTopic(org), oid = orgIdOf(org);
    if (!nt || !dateStr) return [];
    const allGroups = Array.isArray(org?.groups) && org.groups.length
      ? org.groups.filter(g => g && typeof g.n === 'string' && g.n)
      : [{ n: '', t: Array.isArray(org?.teachers) ? org.teachers : [] }];
    const targets = groupName ? allGroups.filter(g => g.n === groupName) : allGroups;
    const prefix = groupName
      ? `${orgPrefix(oid)}-${POLICY_TAG.attendance}-${dateStr}-${nameKey(groupName)}-`
      : `${orgPrefix(oid)}-${POLICY_TAG.attendance}-${dateStr}-`;
    const base = [];
    const addRoleStep = (gKey, gTeachers, role, idx) => {
      if (role === 'teacher') {
        const tList = gTeachers.length ? gTeachers : [''];
        for (const teacherName of tList) {
          const tp = topicFor(nt, 'teacher', teacherName);
          if (!tp) continue;
          const tTag = teacherName ? nameKey(teacherName) : 't';
          base.push({ tp, sid: stepSid(oid, 'attendance', `${dateStr}-${gKey}-${tTag}`, idx) });
        }
      } else {
        const tp = topicFor(nt, role, '');
        if (tp) base.push({ tp, sid: stepSid(oid, 'attendance', `${dateStr}-${gKey}`, idx) });
      }
    };
    for (const g of targets) {
      const gKey = g.n ? nameKey(g.n) : 'all';
      const gTeachers = Array.isArray(g.t) && g.t.length ? g.t : (Array.isArray(org?.teachers) ? org.teachers : []);
      if (opts && opts.all) {
        for (let idx = 0; idx < MAX_STEPS; idx++) {
          for (const role of ROLES) addRoleStep(gKey, gTeachers, role, idx);
        }
      } else {
        p.steps.forEach((step, idx) => addRoleStep(gKey, gTeachers, step.role, idx));
      }
    }
    return collectCancelDeletes(base, opts?.armed, prefix);
  }

  function hasFired(fired, key) {
    if (!fired) return false;
    if (fired instanceof Set) return fired.has(key);
    if (Array.isArray(fired)) return fired.includes(key);
    if (typeof fired === 'object') return !!fired[key];
    return false;
  }

  // Unified pure evaluator across all policies at timestamp `now`.
  // `armedSids` prevents duplicate ntfy sends when a dead-man's switch already scheduled the same sequence_id.
  function evaluateEscalations({ org, trips = [], locs = [], attendance = null, policies = null, now = Date.now(), fired = null, armedSids = null } = {}) {
    const resolved = normalizePolicies(policies || org?.alerts);
    const all = [
      ...planAttendanceAlerts(org, attendance, resolved, now),
      ...planStaleGpsAlerts(org, trips, locs, resolved, now),
    ];
    // Include currently-due late_return alerts for open trips (useful for live board evaluation & fake-time testing)
    for (const t of (trips || []).filter(x => x && x.status === 'out')) {
      for (const a of planTripLateAlerts(org, t, resolved, now)) {
        if (now >= a.dueAt) all.push({ ...a, at: null, scheduled: false });
      }
    }
    // Include currently-due fewer_children alerts for today's short returns
    const today = dateKey(now);
    for (const t of (trips || []).filter(x => x && x.status === 'back' && x.back != null && x.back < x.kids && dateKey(x.at || x.start) === today)) {
      const baseAt = t.at || now;
      for (const a of planFewerChildrenAlerts(org, t, resolved, baseAt)) {
        if (now >= a.dueAt) all.push({ ...a, at: null, scheduled: false });
      }
    }
    const due = all.filter(a => !hasFired(fired, a.dedupKey) && !hasFired(fired, a.sid) && !hasFired(armedSids, a.sid));
    return { due, all, policies: resolved, now };
  }

  const api = {
    ROLES,
    ROLE_LABELS,
    CHANNELS,
    CHANNEL_LABELS,
    POLICY_ORDER,
    POLICY_META,
    MAX_STEPS,
    MAX_AFTER_MIN,
    MIN_THRESHOLD_MIN,
    MAX_THRESHOLD_MIN,
    MIN_COOLDOWN_MIN,
    MAX_COOLDOWN_MIN,
    STALE_REARM_MS,
    NTFY_MAX_DELAY_MS,
    defaultPolicies,
    normalizePolicies,
    validatePolicies,
    isValidHHMM,
    nameKey,
    tripKey,
    formatHHMM,
    dateKey,
    todayAt,
    topicFor,
    stepSid,
    staleThresholdMs,
    staleRearmThrottleMs,
    pingCooldownMs,
    lateGraceMs,
    planTripLateAlerts,
    cancelTripLateAlerts,
    planFewerChildrenAlerts,
    planStaleGpsAlerts,
    planStaleGpsDeadman,
    cancelStaleGpsDeadman,
    rearmStaleGpsDeadman,
    planManualPing,
    planManualTeacherPing,
    planAttendanceAlerts,
    planAttendanceSchedule,
    cancelAttendanceAlerts,
    evaluateEscalations,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GanimPolicies = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
