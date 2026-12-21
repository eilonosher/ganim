// End-to-end tests for teacher flow fixes:
// 1. Offline honesty (no false "sent", single send on reconnect, no silent drop on send error + retry)
// 2. Kid counts (no prefill from previous trip, departure summary confirm, empty return + explicit "ספרתי", back > kids confirm)
// 3. Abnormal return (call-manager button >=44px, "טעיתי במספר" correction with audit trail)
// 4. Readiness check before first trip, active trip edit with audit trail, Undo return & cancel with audit trail
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const { chromium, devices } = require('playwright-core');

const ROOT = path.join(__dirname, '..');
const PORT = 7800 + Math.floor(Math.random() * 500);
const BASE = `http://127.0.0.1:${PORT}/`;
const CHROME = process.env.CHROME || ['/home/ubuntu/.local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const uniq = Math.random().toString(36).slice(2, 8);

let server, browser, M, T, oid1;
const errors = [];

before(async () => {
  server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '--directory', ROOT], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch {} await sleep(100); }
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
});
after(async () => { await browser?.close(); server?.kill(); });

const screenIs = (p, s) => p.waitForFunction(s => document.body.dataset.screen === s, s, { timeout: 20000 });
async function until(fn, what, ms = 20000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { const v = await fn(); if (v) return v; await sleep(150); }
  assert.fail('timed out: ' + what);
}
async function openPhone(url = BASE) {
  const ctx = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block', reducedMotion: 'reduce', permissions: ['geolocation'], geolocation: { latitude: 32.0853, longitude: 34.7818, accuracy: 10 } });
  await ctx.route(/ntfy\.sh/, r => r.fulfill({ status: 200, body: '', headers: { 'access-control-allow-origin': '*' } }));
  await ctx.route(/wa\.me|whatsapp/, r => r.fulfill({ body: 'whatsapp', contentType: 'text/html' }));
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(url);
  return Object.assign(p, { ctx });
}
const trips = (p, o) => p.evaluate(o => fb.monthTrips(o, monthOf(Date.now())), o);

test('setup daycare and teacher; readiness check appears before first trip', async () => {
  M = await openPhone();
  await screenIs(M, 'welcome');
  await M.tap('#asM');
  await screenIs(M, 'login');
  await M.tap('#mode');
  await M.fill('#em', `mgr-tf-${uniq}@example.com`);
  await M.fill('#pw', 'secret123');
  await M.tap('#go');
  await screenIs(M, 'orgs');
  await M.tap('#new');
  await screenIs(M, 'setup');
  await M.fill('#gan', 'מעון הדקל');
  await M.fill('#mph', '050-1112233');
  await M.fill('#phone', '050-9998877');
  await M.fill('#teachers', 'רינה');
  await M.tap('#tAdd');
  await M.tap('#save');
  await M.waitForSelector('#tcodes [data-tw]');
  const inv = await M.evaluate(() => fb.getKeys(oid).then(k => inviteLink(k.tk, 't')));
  oid1 = await M.evaluate(() => oid);

  T = await openPhone(inv);
  await screenIs(T, 'pick');
  await T.locator('.name', { hasText: 'רינה' }).tap();
  await screenIs(T, 'home');

  // Readiness check visible before first trip
  await T.waitForSelector('#readyCard');
  const readyTxt = await T.textContent('#readyCard');
  assert.ok(readyTxt.includes('בדיקת מוכנות לפני טיול ראשון'));
  assert.ok(readyTxt.includes('מיקום'));
  assert.ok(readyTxt.includes('התראות'));
  await T.tap('#checkGeo');
  await until(async () => (await T.textContent('#readyCard')).includes('המיקום מאושר'), 'geo readiness becomes ready');
  // Dismiss and reopen readiness card
  await T.tap('#hideReady');
  assert.equal(await T.locator('#readyCard').count(), 0);
  await T.tap('#openReady');
  await T.waitForSelector('#readyCard');
  await T.tap('#hideReady');
});

test('departure summary confirmation, active trip edit, and empty return count + explicit "ספרתי"', async () => {
  await screenIs(T, 'home');
  await T.fill('#dest', 'הגינה הציבורית');
  await T.fill('#kids', '12');
  await T.fill('#staff', '2');
  await T.tap('#go');

  // Departure confirmation sheet MUST appear with destination, kids, and staff
  await T.waitForSelector('#sheetOk');
  const depTitle = await T.textContent('.sheet .sh');
  assert.ok(depTitle.includes('יוצאים להגינה הציבורית עם 12 ילדים ו2 צוות?'), 'departure summary: ' + depTitle);
  // Cancel keeps on home
  await T.tap('#sheetNo');
  await until(async () => (await T.locator('.sheet').count()) === 0, 'sheet closed');
  assert.equal(await T.evaluate(() => document.body.dataset.screen), 'home');

  // Confirm starts trip
  await T.tap('#go');
  await T.waitForSelector('#sheetOk');
  await T.tap('#sheetOk');
  await screenIs(T, 'trip');
  const tid = await T.evaluate(() => getTrip().id);
  await until(async () => (await trips(M, oid1)).some(t => t.id === tid && t.status === 'out'), 'trip out on server');

  // Edit active trip (destination, kids, staff) with audit record
  await T.tap('#editTrip');
  await T.waitForSelector('#edSave');
  await T.fill('#edDest', 'פארק הירקון');
  await T.fill('#edKids', '14');
  await T.fill('#edStaff', '3');
  await T.tap('#edSave');
  await until(async () => (await T.textContent('.dest')).includes('פארק הירקון'), 'dest updated locally');
  assert.ok((await T.textContent('#hero .meta')).includes('14 ילדים · 3 אנשי צוות'));
  const editedDoc = await until(async () => {
    const t = (await trips(M, oid1)).find(x => x.id === tid);
    return t?.dest === 'פארק הירקון' && t?.kids === 14 && t?.edits?.length === 1 ? t : null;
  }, 'edited trip synced with audit record');
  assert.equal(editedDoc.edits[0].act, 'edit_trip');
  assert.equal(editedDoc.edits[0].by, 'רינה');

  // Return count MUST start empty; tapping #back without count stays on trip
  assert.equal(await T.inputValue('#kidsBack'), '');
  await T.tap('#back');
  await until(async () => !(await T.locator('#toast').isHidden()), 'toast shown for empty return count');
  assert.equal(await T.evaluate(() => document.body.dataset.screen), 'trip');

  // More kids than departed (16 > 14) shows warning and requires explicit confirmation
  await T.fill('#kidsBack', '16');
  assert.ok((await T.textContent('#miss')).includes('יותר מהיוצאים'));
  await T.tap('#back');
  await T.waitForSelector('#sheetOk');
  assert.ok((await T.textContent('.sheet .sh')).includes('חזרו 16 ילדים, אבל יצאו 14?'));
  await T.tap('#sheetNo');
  await until(async () => (await T.locator('.sheet').count()) === 0, 'over-count sheet closed');

  // Using explicit "ספרתי, חזרו כל 14 הילדים" button
  await T.tap('#countedAll');
  assert.equal(await T.inputValue('#kidsBack'), '14');
  await T.tap('#back');
  await screenIs(T, 'done');
  await until(async () => (await T.textContent('#hero')).includes('הגיע ללוח'), 'confirmed on server');

  // Starting a new trip MUST NOT prefill kids from previous trip
  await T.tap('#new');
  await screenIs(T, 'home');
  assert.equal(await T.inputValue('#kids'), '', 'kids must NOT be prefilled from previous trip');
});

test('fewer-children return: big call-manager button, fix wrong number with audit trail, and Undo accidental return & cancel', async () => {
  await screenIs(T, 'home');
  await T.fill('#dest', 'הספרייה');
  await T.fill('#kids', '10');
  await T.fill('#staff', '2');
  await T.tap('#go');
  await T.waitForSelector('#sheetOk');
  await T.tap('#sheetOk');
  await screenIs(T, 'trip');
  const tid = await T.evaluate(() => getTrip().id);
  await until(async () => (await trips(M, oid1)).some(t => t.id === tid && t.status === 'out'), 'trip out');

  // Return with fewer kids (8 < 10)
  await T.fill('#kidsBack', '8');
  await T.tap('#back');
  await T.waitForSelector('#sheetOk');
  await T.tap('#sheetOk');
  await screenIs(T, 'done');
  await until(async () => (await trips(M, oid1)).find(t => t.id === tid)?.status === 'back', 'short return saved');

  // Big call-manager button present with tel: link and >=44px touch target
  const callBtn = T.locator('#callManager');
  await callBtn.waitFor();
  assert.equal(await callBtn.getAttribute('href'), 'tel:+972501112233');
  const callBox = await callBtn.boundingBox();
  assert.ok(callBox.height >= 44, `callManager height ${callBox.height} >= 44`);

  // Fix wrong number ("טעיתי במספר — לתקן") records audit entry and fixes count on server
  const fixBtn = T.locator('#fixCount');
  const fixBox = await fixBtn.boundingBox();
  assert.ok(fixBox.height >= 44, `fixCount height ${fixBox.height} >= 44`);
  await fixBtn.tap();
  await T.waitForSelector('#fixSave');
  await T.fill('#fixKids', '10');
  await T.tap('#fixSave');
  await until(async () => (await T.textContent('#hero')).includes('חזרתם בשלום'), 'done screen updated after fix');
  assert.ok((await T.textContent('#fixAudit')).includes('תוקן על ידי רינה'));
  const fixedDoc = await until(async () => {
    const t = (await trips(M, oid1)).find(x => x.id === tid);
    return t?.back === 10 && t?.edits?.some(e => e.act === 'fix_back') ? t : null;
  }, 'fix_back persisted with audit entry');
  assert.equal(fixedDoc.edits.at(-1).by, 'רינה');
  assert.ok(fixedDoc.edits.at(-1).from.includes('8'));
  assert.ok(fixedDoc.edits.at(-1).to.includes('10'));

  // Undo accidental return ("לחצתי בטעות — עדיין בטיול")
  await T.tap('#undoBack');
  await T.waitForSelector('#sheetOk');
  await T.tap('#sheetOk');
  await screenIs(T, 'trip');
  const reopenedDoc = await until(async () => {
    const t = (await trips(M, oid1)).find(x => x.id === tid);
    return t?.status === 'out' && t?.back === null && t?.edits?.some(e => e.act === 'undo_back') ? t : null;
  }, 'undo_back reopened trip with audit entry');
  assert.equal(reopenedDoc.edits.at(-1).by, 'רינה');

  // Cancel trip and then Undo cancel on home screen
  await T.tap('#cancel');
  await T.waitForSelector('#sheetOk');
  await T.tap('#sheetOk');
  await screenIs(T, 'home');
  await until(async () => (await trips(M, oid1)).find(t => t.id === tid)?.status === 'cancel', 'cancel saved');
  await T.waitForSelector('#undoCancel');
  await T.tap('#undoCancel');
  await screenIs(T, 'trip');
  const uncancelledDoc = await until(async () => {
    const t = (await trips(M, oid1)).find(x => x.id === tid);
    return t?.status === 'out' && t?.edits?.some(e => e.act === 'undo_cancel') ? t : null;
  }, 'undo_cancel reopened trip with audit entry');
  assert.equal(uncancelledDoc.edits.at(-1).by, 'רינה');

  // Finish this trip normally so next test starts clean
  await T.tap('#countedAll');
  await T.tap('#back');
  await screenIs(T, 'done');
  await until(async () => (await T.textContent('#hero')).includes('הגיע ללוח'), 'normal return confirmed');
  await T.tap('#new');
  await screenIs(T, 'home');
});

test('offline honesty: queued report says "נשמר בטלפון, עדיין לא הגיע", sends once on reconnect, and never silently drops on error', async () => {
  await screenIs(T, 'home');
  await T.fill('#dest', 'החווה');
  await T.fill('#kids', '9');
  await T.fill('#staff', '2');
  await T.tap('#go');
  await T.waitForSelector('#sheetOk');
  await T.tap('#sheetOk');
  await screenIs(T, 'trip');
  const tid = await T.evaluate(() => getTrip().id);
  await until(async () => (await trips(M, oid1)).some(t => t.id === tid && t.status === 'out'), 'trip out');

  // Go offline (airplane mode) and return; instrument patchTrip before tapping #back
  await T.evaluate(() => {
    window.__patchCount = 0;
    const orig = fb.patchTrip;
    fb = { ...fb, patchTrip(...a) { window.__patchCount++; return orig(...a); } };
  });
  await T.ctx.setOffline(true);
  await T.tap('#countedAll');
  await T.tap('#back');
  await screenIs(T, 'done');

  const offlineHero = await T.textContent('#hero');
  assert.ok(offlineHero.includes('נשמר בטלפון, עדיין לא הגיע'), 'must show queued status offline: ' + offlineHero);
  assert.ok(!offlineHero.includes('הדיווח נשלח'), 'must NOT claim sent while offline');
  assert.ok(!offlineHero.includes('החזרה כבר מופיעה בלוח'), 'must NOT claim on board while offline');
  await T.waitForSelector('#retrySend');

  // Back online -> sends ONCE and doneScreen updates automatically to "הגיע ללוח"
  await T.ctx.setOffline(false);
  await until(async () => {
    const txt = await T.textContent('#hero');
    return !txt.includes('עדיין לא הגיע') && txt.includes('הגיע ללוח');
  }, 'done screen flips to confirmed on reconnect');
  const sends = await T.evaluate(() => window.__patchCount);
  assert.equal(sends, 1, 'queued report must be sent exactly once');
  await until(async () => (await trips(M, oid1)).find(t => t.id === tid)?.status === 'back', 'return on server');

  // Send error (non-unavailable, e.g. 'internal') MUST NOT silently delete the report; shows error + retry button
  await T.evaluate(() => {
    window.__failNext = true;
    const orig = fb.patchTrip;
    fb = { ...fb, patchTrip(...a) {
      if (window.__failNext) { window.__failNext = false; return Promise.reject(Object.assign(new Error('boom'), { code: 'internal' })); }
      return orig(...a);
    } };
  });
  await T.tap('#fixCount');
  await T.waitForSelector('#fixSave');
  await T.fill('#fixKids', '8');
  await T.tap('#fixSave');
  await until(async () => (await T.textContent('#hero')).includes('שגיאה בשליחה'), 'error status shown instead of silent drop');
  assert.ok((await T.evaluate(() => (LS.get('fbq') || []).length)) > 0, 'failed report must stay in queue');
  await T.waitForSelector('#retrySend');
  await T.tap('#retrySend');
  await until(async () => (await T.textContent('#hero')).includes('דורש טיפול'), 'retry succeeded and cleared error');
  assert.equal(await T.evaluate(() => (LS.get('fbq') || []).length), 0, 'queue empty after successful retry');

  // Verify no horizontal overflow on Pixel 5
  const overflow = await T.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  assert.equal(overflow, false, 'no horizontal overflow on mobile viewport');
});

test('QA items 1, 2, 7, 11: restore active trip after refresh, block duplicate trip for same class, over-count not normalized, enforce teacher-group assignment', async () => {
  // Open a second daycare with 2 classes (כלנית assigned to רינה, נרקיס unassigned) and 2 teachers (רינה, דנה)
  const M2 = await openPhone();
  await screenIs(M2, 'welcome');
  await M2.tap('#asM');
  await screenIs(M2, 'login');
  await M2.tap('#mode');
  await M2.fill('#em', `mgr-qa-${uniq}@example.com`);
  await M2.fill('#pw', 'secret123');
  await M2.tap('#go');
  await screenIs(M2, 'orgs');
  await M2.tap('#new');
  await screenIs(M2, 'setup');
  await M2.fill('#gan', 'מעון השקד');
  await M2.fill('#gName', 'כלנית'); await M2.tap('#gAdd');
  await M2.fill('#gName', 'נרקיס'); await M2.tap('#gAdd');
  await M2.fill('#teachers', 'רינה'); await M2.tap('#tAdd');
  await M2.fill('#teachers', 'דנה'); await M2.tap('#tAdd');
  await M2.tap('#save');
  await M2.waitForSelector('#tcodes [data-tw]');
  const oid2 = await M2.evaluate(() => oid);
  // Assign רינה -> כלנית directly in org so assignment is saved
  await M2.evaluate(async o => {
    const groups = org.groups.map(g => g.n === 'כלנית' ? { ...g, t: ['רינה'] } : g);
    await fb.saveOrg(o, { groups });
  }, oid2);
  const codes = await M2.evaluate(async o => fb.teacherCodes(o, ['רינה', 'דנה']), oid2);
  const linkRina = await M2.evaluate(c => inviteLink(c, 't'), codes.find(([n]) => n === 'רינה')[1]);
  const linkDana = await M2.evaluate(c => inviteLink(c, 't'), codes.find(([n]) => n === 'דנה')[1]);

  // Item 11: רינה is assigned ONLY to כלנית; cannot pick נרקיס
  const R = await openPhone(linkRina);
  await screenIs(R, 'home');
  await until(async () => (await R.locator('#grps [data-grp]').count()) === 1, 'assigned teacher sees only her class');
  assert.equal(await R.locator('#grps [data-grp]').first().getAttribute('data-grp'), 'כלנית');
  assert.ok((await R.textContent('#grpLock')).includes('משויכת לכלנית'));

  // Item 11: דנה has NO assignment -> sees BOTH כלנית and נרקיס
  const D = await openPhone(linkDana);
  await screenIs(D, 'home');
  assert.equal(await D.locator('#grps [data-grp]').count(), 2);

  // רינה departs with כלנית
  await R.fill('#dest', 'הפארק');
  await R.fill('#kids', '10');
  await R.fill('#staff', '2');
  await R.tap('#go');
  await R.waitForSelector('#sheetOk');
  await R.tap('#sheetOk');
  await screenIs(R, 'trip');
  const tid = await R.evaluate(() => getTrip().id);
  await until(async () => (await trips(M2, oid2)).some(t => t.id === tid && t.status === 'out'), 'trip active on server');

  // Item 1 (CRITICAL): Clear localStorage trip + reload -> MUST restore active trip screen from Firestore!
  await R.evaluate(() => LS.set('trip', null));
  await R.reload();
  await screenIs(R, 'trip');
  assert.equal(await R.evaluate(() => getTrip()?.id), tid, 'active trip restored from Firestore after refresh');

  // Item 2 (CRITICAL): דנה tries to open a duplicate trip for כלנית -> blocked with "כבר יש טיול פעיל" + link to active trip
  await D.locator('#grps [data-grp="כלנית"]').tap();
  await D.fill('#dest', 'החוף');
  await D.fill('#kids', '10');
  await D.fill('#staff', '2');
  await D.tap('#go');
  await D.waitForSelector('#goActiveTrip');
  assert.ok((await D.textContent('.sheet .sh')).includes('כבר יש טיול פעיל'));
  assert.equal((await trips(M2, oid2)).filter(t => t.status === 'out' && t.grp === 'כלנית').length, 1, 'no duplicate trip created');
  // Clicking "סגירה" closes sheet, and דנה CAN start a trip for a DIFFERENT class (נרקיס)
  await D.tap('#dupNo');
  await until(async () => (await D.locator('.sheet').count()) === 0, 'dup sheet closed');
  await D.locator('#grps [data-grp="נרקיס"]').tap();
  await D.tap('#go');
  await D.waitForSelector('#sheetOk');
  await D.tap('#sheetOk');
  await screenIs(D, 'trip');
  await until(async () => (await trips(M2, oid2)).some(t => t.status === 'out' && t.grp === 'נרקיס'), 'different class trip allowed');

  // Item 7: רינה returns with MORE kids (12 > 10) -> confirmed, kept as 12, NOT normalized to "חזרו כל 10 הילדים"
  await R.fill('#kidsBack', '12');
  await R.tap('#back');
  await R.waitForSelector('#sheetOk');
  await R.tap('#sheetOk');
  await screenIs(R, 'done');
  assert.ok((await R.textContent('#hero')).includes('חזרתם עם יותר ילדים'));
  const overDoc = await until(async () => {
    const t = (await trips(M2, oid2)).find(x => x.id === tid);
    return t?.status === 'back' && t?.back === 12 ? t : null;
  }, 'over-count saved with real number 12');
  assert.equal(overDoc.back, 12);
  // Manager dashboard backRow must NOT say "חזרו כל 10 הילדים"
  await M2.locator('[data-tab="dash"]').tap();
  await screenIs(M2, 'dash');
  await until(async () => (await M2.textContent('#app')).includes('חזרו 12 ילדים'), 'manager board shows real over-count');
  assert.ok(!(await M2.textContent('#app')).includes('חזרו כל 10 הילדים'), 'board must not normalize over-count to all returned');

  await M2.ctx.close(); await R.ctx.close(); await D.ctx.close();
  assert.deepEqual(errors, [], 'no uncaught page errors');
});
