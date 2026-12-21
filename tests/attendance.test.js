// Daily named attendance: per-group rosters, teacher marking, manager live completion & counts,
// trip departure pre-fill & manual override, no child names on GPS map, tenant isolation, and 320px fit.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const { chromium, devices } = require('playwright-core');

const ROOT = path.join(__dirname, '..');
const PORT = 6900 + Math.floor(Math.random() * 400);
const BASE = `http://127.0.0.1:${PORT}/`;
const CHROME = process.env.CHROME || ['/home/ubuntu/.local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64');
const plain = s => String(s).replace(/[\u2066-\u2069]/g, '');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const uniq = Math.random().toString(36).slice(2, 8);
let server, browser;
const errors = [];

before(async () => {
  server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '--directory', ROOT], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch {} await sleep(100); }
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
});
after(async () => { await browser?.close(); server?.kill(); });

async function phone(url = BASE, opts = {}) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', reducedMotion: 'reduce', ...opts });
  await ctx.addInitScript(() => { window.GANIM_ATTENDANCE = true; });
  await ctx.route(/ntfy\.sh/, r => r.fulfill({ status: 200, body: '', headers: { 'access-control-allow-origin': '*' } }));
  await ctx.route(/wa\.me|whatsapp/, r => r.fulfill({ body: 'whatsapp', contentType: 'text/html' }));
  await ctx.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 200, contentType: 'image/png', body: TILE }));
  const p = await ctx.newPage();
  p.on('dialog', d => d.accept());
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(url);
  return Object.assign(p, { ctx });
}
const toastIs = (p, text) => p.waitForFunction(t => !document.querySelector('#toast').hidden && document.querySelector('#toast').textContent.includes(t), text, { timeout: 15000 });
const screenIs = (p, s) => p.waitForFunction(s => document.body.dataset.screen === s, s, { timeout: 20000 });
async function until(fn, what, ms = 20000) { const end = Date.now() + ms; while (Date.now() < end) { const v = await fn(); if (v) return v; await sleep(150); } assert.fail('timed out: ' + what); }
async function signUp(p, email, as = '#asM', pass = 'secret123') {
  await screenIs(p, 'welcome'); await p.tap(as);
  await screenIs(p, 'login'); await p.tap('#mode');
  await p.fill('#em', email); await p.fill('#pw', pass); await p.tap('#go');
}
async function openDaycare(p, { name, groups = [], teachers }) {
  await screenIs(p, 'orgs'); await p.tap('#new');
  await screenIs(p, 'setup');
  await p.fill('#gan', name);
  for (const [g, a] of groups) { await p.fill('#gName', g); await p.fill('#gAge', a); await p.tap('#gAdd'); }
  for (const t of teachers) { await p.fill('#teachers', t); await p.tap('#tAdd'); }
  await p.tap('#save');
  await toastIs(p, 'המעון נפתח');
  await p.waitForSelector('#tcodes [data-tw]');
}
const denied = (p, fn, ...a) => p.evaluate(async ([src, a]) => { try { await eval(src)(...a); return 'allowed'; } catch (e) { return e.code || e.message; } }, [fn.toString(), a]);
const watchDenied = (p, fn, ...a) => p.evaluate(([src, a]) => new Promise(res => {
  const timer = setTimeout(() => res('timeout'), 8000);
  const off = eval(src)(...a, () => {}, e => { clearTimeout(timer); off?.(); res(e.code || e.message); });
}), [fn.toString(), a]);

let M, T, M2, V, oid1, oid2, tCodeRina, tCodeDana, vLink;

test('manager adds per-group child roster; teacher marks present/absent; manager sees live completion and counts', async () => {
  M = await phone();
  await signUp(M, `att-m1-${uniq}@example.com`);
  await openDaycare(M, { name: 'מעון הארז', groups: [['חצב', '2–3'], ['רימון', '4–5']], teachers: ['רינה', 'דנה'] });
  oid1 = await M.evaluate(() => oid);
  // assign רינה to חצב
  await M.locator('#chips select[data-tg="0"]').selectOption('חצב');
  await M.tap('#save');
  await toastIs(M, 'נשמר');
  await M.waitForSelector('[data-tcode="רינה"]');
  const revealCode = async n => {
    let code = '';
    await until(async () => {
      const txt = (await M.textContent(`[data-tcode="${n}"]`) || '').trim();
      if (/^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(txt)) { code = txt.replace(/[^a-z0-9]/gi, '').toLowerCase(); return true; }
      await M.locator(`[data-tcode="${n}"] + [data-trev]`).click().catch(() => {});
      return false;
    }, `reveal ${n} code`);
    return code;
  };
  tCodeRina = await revealCode('רינה');
  tCodeDana = await revealCode('דנה');
  vLink = await M.evaluate(async () => { const k = await fb.getKeys(oid); return inviteLink(k.vk, 'v'); });

  // manager opens attendance tab and adds 4 children to חצב
  await M.tap('[data-tab="att"]');
  await screenIs(M, 'att');
  await M.locator('[data-ag="חצב"]').tap();
  await M.fill('#kidName', 'נועם כהן, מאיה לוי, איתן שפירא, תמר גולן');
  await M.tap('#kidAdd');
  await until(async () => (await M.locator('.att-row').count()) === 4, '4 children added to חצב');

  // teacher רינה joins with her personal code and opens daily attendance
  T = await phone(BASE + `#j=${oid1}.${tCodeRina}`, { geolocation: { latitude: 32.0853, longitude: 34.7818 }, permissions: ['geolocation'] });
  await screenIs(T, 'home');
  await until(async () => plain(await T.textContent('#openAtt')).includes('נוכחות היום טרם סומנה'), 'teacher sees attendance not marked yet');
  await T.tap('#openAtt');
  await screenIs(T, 'att');
  await until(async () => (await T.locator('.att-row').count()) === 4, 'teacher sees all 4 children');

  // mark all present, then mark איתן שפירא absent -> 3 present, 1 absent, done
  await T.tap('#markAllIn');
  await until(async () => (await T.textContent('#attPresent')) === '4' && (await T.textContent('#attLeft')) === '0', 'mark all present works');
  const eitanRow = T.locator('.att-row', { hasText: 'איתן שפירא' });
  await eitanRow.locator('[data-val="out"]').tap();
  await until(async () => (await T.textContent('#attPresent')) === '3' && (await T.textContent('#attAbsent')) === '1' && plain(await T.textContent('#attSum')).includes('נוכחות היום הושלמה'), '3 present, 1 absent, completed');

  // teacher switches to רימון, adds 2 children and marks only 1 present (in-progress)
  await T.locator('[data-ag="רימון"]').tap();
  await M.waitForTimeout(100);
  await T.fill('#kidName', 'אורי דן, שירה בר');
  await T.tap('#kidAdd');
  await until(async () => (await T.locator('.att-row').count()) === 2, '2 children added to רימון');
  await T.locator('.att-row', { hasText: 'אורי דן' }).locator('[data-val="in"]').tap();
  await until(async () => (await T.textContent('#attPresent')) === '1' && (await T.textContent('#attLeft')) === '1', '1 present, 1 unmarked in רימון');

  // manager dashboard shows live completion & counts per group
  await M.tap('[data-tab="dash"]');
  await screenIs(M, 'dash');
  await until(async () => {
    const txt = plain(await M.textContent('.db'));
    return txt.includes('1 מתוך 2 הושלמו · 4 נוכחים · 1 חסרים')
      && txt.includes('הושלמה · 3 נוכחים, 1 חסרים · רינה')
      && txt.includes('בתהליך · 1 נוכחים, 0 חסרים, נותרו 1');
  }, 'manager dashboard shows live attendance completion and counts');

  // clicking a group row in #attBoard opens that group on the attendance tab
  await M.locator('#attBoard [data-attg="רימון"]').tap();
  await screenIs(M, 'att');
  await until(async () => (await T.locator('.att-row').count()) === 2 && plain(await M.textContent('#attList')).includes('אורי דן'), 'manager jumped to רימון attendance');
});

test('trip departure form pre-fills today present count per group, stays editable, and GPS map never shows child names', async () => {
  // return teacher to home on חצב
  await T.locator('[data-ag="חצב"]').tap();
  await T.tap('#attDone');
  await screenIs(T, 'home');
  await until(async () => (await T.inputValue('#kids')) === '3', 'kids count pre-filled with 3 present from חצב');
  assert.match(plain(await T.textContent('#kidsHint')), /לפי נוכחות היום \(3 נוכחים\)/);

  // assigned teacher רינה is locked to חצב; verify unassigned teacher can switch between חצב (3) and רימון (1)
  assert.equal(await T.locator('[data-grp]').count(), 1, 'assigned teacher sees only her class');
  const TD = await phone(BASE + `#j=${oid1}.${tCodeDana}`);
  await screenIs(TD, 'home');
  await TD.locator('[data-grp="רימון"]').tap();
  await until(async () => (await TD.inputValue('#kids')) === '1', 'switching to רימון pre-fills 1');
  await TD.locator('[data-grp="חצב"]').tap();
  await until(async () => (await TD.inputValue('#kids')) === '3', 'switching back to חצב pre-fills 3');
  await TD.ctx.close();

  // teacher edits count down to 2 (e.g. one child stayed at the daycare)
  await T.locator('[data-step="kids"][data-d="-1"]').tap();
  assert.equal(await T.inputValue('#kids'), '2', 'pre-filled count is editable');
  assert.match(plain(await T.textContent('#kidsHint')), /עודכן ליציאה זו/);

  // start trip with edited count (2) and check manager board + GPS map privacy
  await T.fill('#dest', 'הגינה הציבורית');
  await T.fill('#staff', '2');
  await T.tap('#go');
  await T.waitForSelector('.sheet #sheetOk');
  await T.tap('.sheet #sheetOk');
  await screenIs(T, 'trip');

  await M.tap('[data-tab="dash"]');
  await screenIs(M, 'dash');
  await until(async () => plain(await M.textContent('#grpBoard')).includes('בטיול, 2 ילדים · הגינה הציבורית'), 'board reflects manually edited trip count of 2');
  await until(async () => (await M.locator('.lmk').count()) >= 1, 'GPS marker appears on manager map');
  await M.locator('.lmk').first().click();
  const mapText = plain(await M.locator('.lmap').innerText());
  for (const forbidden of ['נועם', 'מאיה', 'איתן', 'תמר', 'אורי', 'שירה', 'ילד']) {
    assert.ok(!mapText.includes(forbidden), `GPS map must not show "${forbidden}": ${mapText}`);
  }
});

test('tenant isolation and security rules: other org, viewer-only officer, bad counts, and revoked teacher are denied', async () => {
  // 1. Manager of another daycare (oid2) cannot read or write oid1 rosters or attendance
  M2 = await phone();
  await signUp(M2, `att-m2-${uniq}@example.com`);
  await openDaycare(M2, { name: 'מעון אחר', groups: [['אורן', '3–4']], teachers: ['גלית'] });
  oid2 = await M2.evaluate(() => oid);

  assert.equal(await watchDenied(M2, (o, cb, err) => fb.watchRosters(o, cb, err), oid1), 'permission-denied', 'other tenant cannot watch rosters');
  assert.equal(await watchDenied(M2, (o, d, cb, err) => fb.watchAttendance(o, d, cb, err), oid1, await M.evaluate(() => dayKey())), 'permission-denied', 'other tenant cannot watch attendance');
  assert.equal(await denied(M2, async o => {
    await fb.putRoster(o, 'g_default', { grp: '', kids: [{ id: 'k1', n: 'חדירה' }], at: Date.now(), by: 'מנהלת', uid: fb.user().uid });
  }, oid1), 'permission-denied', 'other tenant cannot write roster');
  assert.equal(await denied(M2, async o => {
    const d = dayKey();
    await fb.putAttendance(o, `${d}_g_default`, { day: d, grp: '', marks: {}, present: 0, absent: 0, total: 0, done: false, by: 'מנהלת', at: Date.now(), uid: fb.user().uid });
  }, oid1), 'permission-denied', 'other tenant cannot write attendance');

  // 2. Viewer-only security officer (קב"ט) cannot read or write rosters/attendance
  V = await phone(vLink);
  await screenIs(V, 'login');
  assert.equal(await V.textContent('#go'), 'הרשמה');
  await V.fill('#em', `att-v-${uniq}@example.com`); await V.fill('#pw', 'secret123'); await V.tap('#go');
  await screenIs(V, 'kabat');
  await until(async () => plain(await V.textContent('.db')).includes('מעון הארז'), 'viewer sees daycare on board');
  const kabatText = plain(await V.textContent('.db'));
  for (const child of ['נועם', 'מאיה', 'איתן', 'תמר', 'אורי', 'שירה']) {
    assert.ok(!kabatText.includes(child), `viewer board must not show child name ${child}`);
  }
  assert.equal(await watchDenied(V, (o, cb, err) => fb.watchRosters(o, cb, err), oid1), 'permission-denied', 'viewer cannot watch rosters');
  assert.equal(await watchDenied(V, (o, d, cb, err) => fb.watchAttendance(o, d, cb, err), oid1, await M.evaluate(() => dayKey())), 'permission-denied', 'viewer cannot watch attendance');

  // 3. Teacher cannot spoof another teacher's name or write invalid counts (present + absent > total)
  assert.equal(await denied(T, async o => {
    const d = dayKey();
    await fb.putAttendance(o, `${d}_g_default`, { day: d, grp: '', marks: {}, present: 0, absent: 0, total: 0, done: false, by: 'דנה', at: Date.now(), uid: fb.user().uid });
  }, oid1), 'permission-denied', 'teacher with personal code cannot spoof by');
  assert.equal(await denied(T, async o => {
    const d = dayKey();
    await fb.putAttendance(o, `${d}_g_default`, { day: d, grp: '', marks: {}, present: 5, absent: 2, total: 4, done: false, by: 'רינה', at: Date.now(), uid: fb.user().uid });
  }, oid1), 'permission-denied', 'cannot write present + absent > total');

  // 4. Revoked teacher loses access to rosters and attendance
  const T2 = await phone(BASE + `#j=${oid1}.${tCodeDana}`);
  await screenIs(T2, 'home');
  await M.tap('[data-tab="setup"]');
  await screenIs(M, 'setup');
  await M.waitForSelector('[data-tcode="דנה"]');
  await M.locator('.tcr', { hasText: 'דנה' }).locator('[data-tx]').tap();
  await M.locator('.sheet #sheetOk').tap();
  await toastIs(M, 'דנה הוצאה');
  await until(async () => (await T2.evaluate(() => document.body.dataset.screen)) === 'joining', 'revoked teacher disconnected');
  const cachedLeft = await T2.evaluate(o => Object.keys(localStorage).filter(k => k.includes('rosters:' + o) || k.includes('att:' + o + ':')), oid1);
  assert.deepEqual(cachedLeft, [], 'revoked teacher local attendance cache is cleared');
  assert.equal(await denied(T2, async o => {
    await fb.putRoster(o, 'g_default', { grp: '', kids: [], at: Date.now(), by: 'דנה', uid: fb.user().uid });
  }, oid1), 'permission-denied', 'revoked teacher cannot write roster');
  assert.equal(await watchDenied(T2, (o, d, cb, err) => fb.watchAttendance(o, d, cb, err), oid1, await M.evaluate(() => dayKey())), 'permission-denied', 'revoked teacher cannot watch attendance');
  await T2.ctx.close();
});

test('attendance and home screens fit cleanly on a 320px phone with no horizontal overflow', async () => {
  // Close active trip first so teacher can inspect home & att at 320px
  await T.tap('#countedAll');
  await T.tap('#back');
  await screenIs(T, 'done');
  await T.tap('#new');
  await screenIs(T, 'home');

  await T.setViewportSize({ width: 320, height: 568 });
  const checkFit = async label => {
    const over = await T.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(over <= 0, `${label}: no horizontal overflow (got ${over})`);
    const off = await T.evaluate(() => [...document.querySelectorAll('button, input')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1); }).map(e => e.id || e.className));
    assert.deepEqual(off, [], `${label}: every control inside 320px viewport`);
  };
  await checkFit('teacher home with attendance banner');
  await T.tap('#openAtt');
  await screenIs(T, 'att');
  await checkFit('teacher attendance screen');
  await T.tap('#toggleEditKids');
  await checkFit('teacher attendance screen (edit roster mode)');
});

test('revoked teacher clears active trip, stops web & native GPS, clears oid queue, and does not render old trip in new daycare', async () => {
  // Add a temporary teacher 'מיכל' to oid1, get her personal code, start a trip with native bridge stub + pending fbq
  await M.tap('[data-tab="setup"]');
  await screenIs(M, 'setup');
  await M.fill('#teachers', 'מיכל'); await M.tap('#tAdd');
  await M.tap('#save'); await toastIs(M, 'נשמר');
  await M.waitForSelector('[data-tcode="מיכל"]');
  let tCodeMichal = '';
  await until(async () => {
    const txt = (await M.textContent('[data-tcode="מיכל"]') || '').trim();
    if (/^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(txt)) { tCodeMichal = txt.replace(/[^a-zA-Z0-9]/g, '').toLowerCase(); return true; }
    await M.locator('[data-tcode="מיכל"] + [data-trev]').click().catch(() => {});
    return false;
  }, 'reveal מיכל code');
  const inv2 = await M2.evaluate(() => fb.getKeys(oid).then(k => inviteLink(k.tk, 't')));

  const T3 = await phone(BASE + `#j=${oid1}.${tCodeMichal}`);
  await screenIs(T3, 'home');
  await T3.evaluate(() => {
    window.__nativeStops = [];
    window.GanimAndroid = {
      isTracking: () => true,
      startTrip: () => {},
      stopTrip: payload => window.__nativeStops.push(JSON.parse(payload)),
      updateAuth: () => {},
    };
  });
  await T3.locator('[data-grp]').first().tap();
  await T3.fill('#dest', 'הפארק'); await T3.fill('#kids', '4'); await T3.fill('#staff', '1');
  await T3.tap('#go');
  await T3.waitForSelector('.sheet #sheetOk');
  await T3.tap('.sheet #sheetOk');
  await screenIs(T3, 'trip');
  await T3.evaluate(o => {
    LS.set('fbq', [...(LS.get('fbq') || []), { oid: o, id: 'queued1', data: { status: 'out' } }]);
  }, oid1);

  // Manager revokes מיכל
  await M.locator('.tcr', { hasText: 'מיכל' }).locator('[data-tx]').tap();
  await M.locator('.sheet #sheetOk').tap();
  await toastIs(M, 'מיכל הוצאה');

  await until(async () => (await T3.evaluate(() => document.body.dataset.screen)) === 'joining', 'revoked teacher disconnected from active trip');
  const afterRevoke = await T3.evaluate(o => ({
    trip: LS.get('trip'),
    fbqForOid: (LS.get('fbq') || []).filter(x => x.oid === o),
    nativeStops: window.__nativeStops,
    geoTid: geo.tid,
  }), oid1);
  assert.equal(afterRevoke.trip, null, 'revoked teacher trip cleared from localStorage');
  assert.deepEqual(afterRevoke.fbqForOid, [], 'pending fbq items for revoked oid cleared');
  assert.ok(afterRevoke.nativeStops.length >= 1, 'native Android bridge stopTrip called on revocation');
  assert.equal(afterRevoke.geoTid, null, 'web GPS stopped on revocation');

  // Even if a stale trip from oid1 were present in localStorage, joining M2's daycare never renders it
  await T3.evaluate(o => LS.set('trip', { id: 'stale1', oid: o, start: Date.now(), dest: 'ישן', kids: 3, staff: 1, by: 'מיכל' }), oid1);
  await T3.goto(inv2);
  await screenIs(T3, 'pick');
  await T3.locator('.name').first().tap();
  await screenIs(T3, 'home');
  assert.equal(await T3.evaluate(() => getTrip()), null, 'getTrip never returns a trip belonging to another oid');
  await T3.ctx.close();
});

test('offline attendance marks queue durably, show Hebrew status, survive snapshots, and sync on reconnect', async () => {
  if ((await T.evaluate(() => document.body.dataset.screen)) !== 'att') {
    await T.tap('#openAtt');
    await screenIs(T, 'att');
  }

  // Go truly offline at the browser context level
  await T.ctx.setOffline(true);

  // Toggle first child to absent ('out') while offline
  const firstKid = await T.locator('[data-krow]').first().getAttribute('data-krow');
  await T.locator(`[data-krow="${firstKid}"] [data-val="out"]`).tap();
  await T.waitForSelector('#attPending');
  const pendingTxt = plain(await T.textContent('#attPending'));
  assert.ok(pendingTxt.includes('נשמר בטלפון'), `pending status shown in Hebrew (got: ${pendingTxt})`);

  // Verify the queued mark is persisted in attq and visible in UI
  const queuedState = await T.evaluate(({ kid }) => ({
    q: LS.get('attq') || [],
    isOut: document.querySelector(`[data-krow="${kid}"] [data-val="out"]`)?.classList.contains('on'),
  }), { kid: firstKid });
  assert.equal(queuedState.isOut, true, 'queued offline mark stays visible');
  assert.ok(queuedState.q.some(x => x.patch && x.patch[firstKid] === 'out'), 'mark durably queued in attq');

  // Reconnect -> online event flushes attq and syncs to Firestore
  await T.ctx.setOffline(false);
  await until(async () => (await T.locator('#attPending').count()) === 0, 'pending banner cleared after reconnect sync', 20000);
  await until(async () => {
    const docs = await M.evaluate(async () => fb.getAttendance(oid, dayKey()));
    return docs.some(d => d.marks && d.marks[firstKid] === 'out');
  }, 'offline attendance mark synced to Firestore', 20000);
});

test('signOutAll clears all rosters and attendance caches across every daycare', async () => {
  // Seed localStorage with rosters/att caches for multiple daycares on M2
  await M2.evaluate(() => {
    LS.set('rosters:other_org_1', [{ id: 'g1', kids: [{ id: 'k1', n: 'ילד-סודי-1' }] }]);
    LS.set('att:other_org_1:2026-05-10', [{ id: '2026-05-10_g1', marks: { k1: 'in' } }]);
    LS.set('rosters:other_org_2', [{ id: 'g2', kids: [{ id: 'k2', n: 'ילד-סודי-2' }] }]);
    LS.set('att:other_org_2:2026-05-10', [{ id: '2026-05-10_g2', marks: { k2: 'out' } }]);
  });
  await M2.tap('[data-tab="setup"]');
  await screenIs(M2, 'setup');
  await M2.tap('#out');
  await M2.locator('.sheet #sheetOk').tap();
  await screenIs(M2, 'welcome');

  const leftover = await M2.evaluate(() =>
    Object.keys(localStorage).filter(k => k.includes('rosters:') || k.includes('att:') || k.includes('attq'))
  );
  assert.deepEqual(leftover, [], 'signOutAll cleared every rosters:*, att:*, and attq key across all orgs');
});

test('no page errors', async () => {
  assert.deepEqual(errors, []);
  await M?.ctx.close();
  await T?.ctx.close();
  await M2?.ctx.close();
  await V?.ctx.close();
});
