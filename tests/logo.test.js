// Officer-managed council logo: upload, resize/compress, limits, accessible fallback,
// propagation across officer/manager/teacher screens, Firestore security rules, and tenant isolation.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const { chromium, devices } = require('playwright-core');

const ROOT = path.join(__dirname, '..');
const PORT = 6900 + Math.floor(Math.random() * 500);
const BASE = `http://127.0.0.1:${PORT}/`;
const CHROME = process.env.CHROME || ['/home/ubuntu/.local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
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
  const p = await ctx.newPage();
  p.on('dialog', d => d.accept());
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(url);
  return Object.assign(p, { ctx });
}
const toastIs = (p, text) => p.waitForFunction(t => !document.querySelector('#toast').hidden && document.querySelector('#toast').textContent.includes(t), text, { timeout: 15000 });
const hideToast = p => p.evaluate(() => { document.querySelector('#toast').hidden = true; });
const screenIs = (p, s) => p.waitForFunction(s => document.body.dataset.screen === s, s, { timeout: 20000 });
async function until(fn, what, ms = 20000) { const end = Date.now() + ms; while (Date.now() < end) { const v = await fn(); if (v) return v; await sleep(150); } assert.fail('timed out: ' + what); }
const press = (p, sel) => p.evaluate(sel => { const e = document.querySelector(sel); e.scrollIntoView({ block: 'center' }); e.click(); }, sel);

async function signUp(p, email, as = '#asM', pass = 'secret123') {
  await screenIs(p, 'welcome'); await p.tap(as);
  await screenIs(p, 'login'); await p.tap('#mode');
  await p.fill('#em', email); await p.fill('#pw', pass); await p.tap('#go');
}
async function makePngBuffer(p, w, h, fill) {
  const b64 = await p.evaluate(([w, h, fill]) => {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, Math.min(w, h) / 3, 0, Math.PI * 2);
    ctx.fill();
    return cv.toDataURL('image/png').split(',')[1];
  }, [w, h, fill]);
  return Buffer.from(b64, 'base64');
}
async function topbarLogoInfo(p) {
  return p.evaluate(() => {
    const el = document.querySelector('.topbar .clogo');
    if (!el) return null;
    const img = el.querySelector('img');
    return {
      kind: el.dataset.councilLogo,
      role: el.getAttribute('role'),
      ariaLabel: el.getAttribute('aria-label'),
      src: img ? img.getAttribute('src') : '',
      alt: img ? img.getAttribute('alt') : '',
      naturalWidth: img ? img.naturalWidth : 0,
      naturalHeight: img ? img.naturalHeight : 0,
    };
  });
}

let K1, M1, T1, K2, M2, T2, pid1, pid2, pid1b, inv1, inv2, logo1, logo2;

test('setup: two independent councils (officers, managers, teachers) start with accessible fallback logos', async () => {
  K1 = await phone();
  await signUp(K1, `logo-k1-${uniq}@example.com`, '#asV');
  await screenIs(K1, 'kabat');
  await K1.tap('[data-ktab="places"]');
  await K1.tap('#newPlace');
  await K1.fill('#placeName', 'מעון הגליל');
  await K1.fill('#placePhone', '050-1112233');
  await K1.tap('#placeOk');
  await K1.waitForSelector('#placeCode');
  await K1.tap('#placeRev');
  const code1 = (await K1.textContent('#placeCode')).trim();
  pid1 = await K1.evaluate(() => fb.viewOrgs().then(l => l.find(o => o.name === 'מעון הגליל').oid));
  await K1.tap('#placeNo');

  M1 = await phone();
  await signUp(M1, `logo-m1-${uniq}@example.com`);
  await screenIs(M1, 'orgs');
  await M1.fill('#code', code1); await M1.tap('#codeOk');
  await screenIs(M1, 'setup');
  await M1.fill('#gName', 'חצב'); await press(M1, '#gAdd');
  await M1.fill('#teachers', 'רינה'); await press(M1, '#tAdd');
  await hideToast(M1); await press(M1, '#save'); await toastIs(M1, 'נשמר');
  inv1 = await M1.evaluate(() => fb.getKeys(oid).then(k => inviteLink(k.tk, 't')));

  T1 = await phone(inv1);
  await screenIs(T1, 'pick');

  // Accessible fallback on all three roles before any logo is uploaded
  for (const [label, page] of [['officer', K1], ['manager', M1], ['teacher pick', T1]]) {
    const info = await topbarLogoInfo(page);
    assert.equal(info?.kind, 'fallback', `${label} shows fallback emblem`);
    assert.equal(info?.role, 'img', `${label} fallback has role=img`);
    assert.ok(info?.ariaLabel && info.ariaLabel.length > 0, `${label} fallback has aria-label`);
  }

  // Council 2
  K2 = await phone();
  await signUp(K2, `logo-k2-${uniq}@example.com`, '#asV');
  await screenIs(K2, 'kabat');
  await K2.tap('[data-ktab="places"]');
  await K2.tap('#newPlace');
  await K2.fill('#placeName', 'מעון הנגב');
  await K2.tap('#placeOk');
  await K2.waitForSelector('#placeCode');
  await K2.tap('#placeRev');
  const code2 = (await K2.textContent('#placeCode')).trim();
  pid2 = await K2.evaluate(() => fb.viewOrgs().then(l => l.find(o => o.name === 'מעון הנגב').oid));
  await K2.tap('#placeNo');

  M2 = await phone();
  await signUp(M2, `logo-m2-${uniq}@example.com`);
  await screenIs(M2, 'orgs');
  await M2.fill('#code', code2); await M2.tap('#codeOk');
  await screenIs(M2, 'setup');
  await M2.fill('#teachers', 'דנה'); await press(M2, '#tAdd');
  await hideToast(M2); await press(M2, '#save'); await toastIs(M2, 'נשמר');
  inv2 = await M2.evaluate(() => fb.getKeys(oid).then(k => inviteLink(k.tk, 't')));

  T2 = await phone(inv2);
  await screenIs(T2, 'pick');
  await T2.locator('.name', { hasText: 'דנה' }).tap();
  await screenIs(T2, 'home');
});

test('officer uploads a large logo in settings: resized/compressed and shown across all officer, manager and teacher screens', async () => {
  await K1.tap('[data-ktab="settings"]');
  await K1.waitForSelector('#logoPick');

  // Upload an 800x600 PNG; verify it gets resized to <= 256px and compressed to <= 60KB
  const bigPng = await makePngBuffer(K1, 800, 600, '#1d4ed8');
  await hideToast(K1);
  await K1.setInputFiles('#logoFile', { name: 'council-logo.png', mimeType: 'image/png', buffer: bigPng });
  await toastIs(K1, 'לוגו המועצה נשמר');

  const kInfo = await until(async () => {
    const i = await topbarLogoInfo(K1);
    return i?.kind === 'img' && i.naturalWidth > 0 ? i : null;
  }, 'officer topbar shows uploaded logo');
  logo1 = kInfo.src;
  assert.match(logo1, /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/);
  assert.ok(logo1.length <= 60000, `compressed data URL <= 60KB (got ${logo1.length})`);
  assert.ok(kInfo.naturalWidth <= 256 && kInfo.naturalHeight <= 256, `resized <= 256px (got ${kInfo.naturalWidth}x${kInfo.naturalHeight})`);
  assert.equal(kInfo.alt, 'לוגו המועצה');

  // All 4 officer tabs show the council logo
  for (const tab of ['dash', 'places', 'rep', 'settings']) {
    await K1.tap(`[data-ktab="${tab}"]`);
    const info = await topbarLogoInfo(K1);
    assert.equal(info?.kind, 'img', `officer tab ${tab} shows logo`);
    assert.equal(info?.src, logo1, `officer tab ${tab} matches council 1 logo`);
  }

  // Manager screens: setup, dash, att, hist, orgs
  await until(async () => (await topbarLogoInfo(M1))?.src === logo1, 'manager setup receives logo live');
  for (const tab of ['dash', 'att', 'hist', 'setup']) {
    await M1.tap(`[data-tab="${tab}"]`);
    const info = await topbarLogoInfo(M1);
    assert.equal(info?.kind, 'img', `manager tab ${tab} shows logo`);
    assert.equal(info?.src, logo1);
  }
  // Manager orgs screen shows logo on the facility row
  await press(M1, '#orgs');
  await screenIs(M1, 'orgs');
  await M1.waitForSelector('.opt .clogo img');
  assert.equal(await M1.getAttribute('.opt .clogo img', 'src'), logo1);
  await M1.tap('[data-o="0"]');
  await screenIs(M1, 'dash');

  // Teacher screens: pick, home, att, trip, done
  await until(async () => (await topbarLogoInfo(T1))?.src === logo1, 'teacher pick receives logo live');
  await T1.locator('.name', { hasText: 'רינה' }).tap();
  await screenIs(T1, 'home');
  assert.equal((await topbarLogoInfo(T1))?.src, logo1, 'teacher home shows logo');

  await T1.tap('#openAtt');
  await screenIs(T1, 'att');
  assert.equal((await topbarLogoInfo(T1))?.src, logo1, 'teacher attendance screen shows logo');
  await T1.tap('#attBack');
  await screenIs(T1, 'home');

  await T1.fill('#dest', 'הפארק'); await T1.fill('#kids', '10'); await T1.fill('#staff', '2');
  await T1.tap('#go');
  await T1.waitForSelector('.sheet #sheetOk');
  await T1.tap('.sheet #sheetOk');
  await screenIs(T1, 'trip');
  assert.equal((await topbarLogoInfo(T1))?.src, logo1, 'teacher trip shows logo');

  // Officer opens a second place AFTER logo upload -> inherits logo automatically
  await K1.tap('[data-ktab="places"]');
  await K1.tap('#newPlace');
  await K1.fill('#placeName', 'גן הארז');
  await K1.tap('#placeOk');
  await K1.waitForSelector('#placeCode');
  pid1b = await K1.evaluate(() => fb.viewOrgs().then(l => l.find(o => o.name === 'גן הארז').oid));
  await K1.tap('#placeNo');
  const inherited = await K1.evaluate(o => fb.viewOrgs().then(l => l.find(x => x.oid === o)?.logo || ''), pid1b);
  assert.equal(inherited, logo1, 'new facility created by officer inherits council logo');
});

test('invalid uploads (SVG, text, corrupt image, >5MB) are safely rejected without changing the logo', async () => {
  await K1.tap('[data-ktab="settings"]');
  await K1.waitForSelector('#logoPick');

  // SVG XSS attempt
  await hideToast(K1);
  await K1.setInputFiles('#logoFile', { name: 'xss.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>') });
  await toastIs(K1, 'PNG, JPG או WebP');

  // Plain text file
  await hideToast(K1);
  await K1.setInputFiles('#logoFile', { name: 'notimg.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await toastIs(K1, 'PNG, JPG או WebP');

  // Corrupt PNG
  await hideToast(K1);
  await K1.setInputFiles('#logoFile', { name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('not a real png') });
  await toastIs(K1, 'לא הצלחתי לקרוא');

  // Oversized file (>5MB)
  await hideToast(K1);
  const resTooBig = await K1.evaluate(async () => {
    const big = new File([new Uint8Array(5 * 1024 * 1024 + 10)], 'huge.png', { type: 'image/png' });
    try { await processLogoFile(big); return 'ok'; } catch (e) { return e.message; }
  });
  assert.ok(resTooBig.includes('גדולה מדי'), `oversized rejected: ${resTooBig}`);

  // Existing logo remained unchanged
  assert.equal((await topbarLogoInfo(K1))?.src, logo1);
});

test('security & tenant isolation: manager/teacher/viewer cannot replace logo; Firestore rules reject invalid payloads; councils stay isolated', async () => {
  // Council 2 still sees fallback (NOT Council 1's logo)
  for (const [label, page] of [['officer 2', K2], ['manager 2', M2], ['teacher 2', T2]]) {
    const info = await topbarLogoInfo(page);
    assert.equal(info?.kind, 'fallback', `${label} does not see council 1 logo`);
  }

  // Officer 2 uploads a different logo (green) -> only Council 2 sees it
  await K2.tap('[data-ktab="settings"]');
  const png2 = await makePngBuffer(K2, 200, 200, '#047857');
  await hideToast(K2);
  await K2.setInputFiles('#logoFile', { name: 'council2.png', mimeType: 'image/png', buffer: png2 });
  await toastIs(K2, 'לוגו המועצה נשמר');
  logo2 = (await until(async () => { const i = await topbarLogoInfo(K2); return i?.kind === 'img' ? i : null; }, 'officer 2 logo')).src;
  assert.notEqual(logo2, logo1);
  await until(async () => (await topbarLogoInfo(T2))?.src === logo2, 'teacher 2 sees council 2 logo');
  assert.equal((await topbarLogoInfo(T1))?.src, logo1, 'teacher 1 still sees council 1 logo');

  // Manager of officer-owned facility CANNOT replace or clear logo
  assert.equal(await M1.evaluate(([o, l]) => fb.saveOrg(o, { logo: l }).then(() => 'allowed', e => e.code), [pid1, logo2]), 'permission-denied');
  assert.equal(await M1.evaluate(o => fb.saveOrg(o, { logo: '' }).then(() => 'allowed', e => e.code), pid1), 'permission-denied');

  // Manager of officer-owned facility CAN still save her own settings without losing the logo
  await M1.tap('[data-tab="setup"]');
  await screenIs(M1, 'setup');
  await M1.fill('#mph', '054-8889900');
  await hideToast(M1); await press(M1, '#save'); await toastIs(M1, 'נשמר');
  assert.equal((await topbarLogoInfo(M1))?.src, logo1, 'logo intact after manager saves settings');

  // Teacher CANNOT modify logo
  assert.equal(await T1.evaluate(([o, l]) => fb.saveOrg(o, { logo: l }).then(() => 'allowed', e => e.code), [pid1, logo2]), 'permission-denied');

  // Officer 2 CANNOT read or write Officer 1's council profile document
  const k1Uid = await K1.evaluate(() => fb.user().uid);
  const crossRead = await K2.evaluate(async u => {
    const F = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');
    const A = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js');
    const db = F.getFirestore(A.getApp());
    try { await F.getDoc(F.doc(db, 'officers', u)); return 'allowed'; } catch (e) { return e.code; }
  }, k1Uid);
  assert.equal(crossRead, 'permission-denied', 'officer 2 cannot read officer 1 profile');

  const crossWrite = await K2.evaluate(async ([u, l]) => {
    const F = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');
    const A = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js');
    const db = F.getFirestore(A.getApp());
    try { await F.setDoc(F.doc(db, 'officers', u), { logo: l, u: Date.now() }); return 'allowed'; } catch (e) { return e.code; }
  }, [k1Uid, logo2]);
  assert.equal(crossWrite, 'permission-denied', 'officer 2 cannot write officer 1 profile');

  // Firestore rules reject invalid logo payloads directly (SVG, javascript:, https:, oversized)
  for (const [label, bad] of [
    ['svg', 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='],
    ['js', 'javascript:alert(1)'],
    ['http', 'https://evil.example/logo.png'],
    ['oversized', 'data:image/png;base64,' + 'A'.repeat(70000)],
  ]) {
    const orgRes = await K1.evaluate(([o, v]) => fb.saveOrg(o, { logo: v }).then(() => 'allowed', e => e.code), [pid1, bad]);
    assert.equal(orgRes, 'permission-denied', `orgs rule rejects ${label} logo`);
    const profRes = await K1.evaluate(v => fb.saveCouncilLogo(v, []).then(() => 'allowed', e => e.code), bad);
    assert.equal(profRes, 'permission-denied', `officers rule rejects ${label} logo`);
  }

  // Non-owner manager cannot create a standalone facility with a logo
  const standaloneCreate = await M1.evaluate(l => fb.createOrg({ name: 'גן עצמאי', phone: '', ch: '', remind: 120, groups: [], teachers: ['יעל'], logo: l }, false).then(() => 'allowed', e => e.code), logo1);
  assert.equal(standaloneCreate, 'permission-denied', 'non-owner cannot create org with council logo');

  // Switching officers on the same phone shows no leftovers of Council 1's logo
  await K1.tap('#out');
  await K1.waitForSelector('.sheet #sheetOk');
  await K1.tap('#sheetOk');
  await screenIs(K1, 'welcome');
  await K1.tap('#asV');
  await screenIs(K1, 'login');
  await K1.fill('#em', `logo-k2-${uniq}@example.com`);
  await K1.fill('#pw', 'secret123');
  await K1.tap('#go');
  await screenIs(K1, 'kabat');
  await until(async () => (await topbarLogoInfo(K1))?.src === logo2, 'switched phone shows council 2 logo, not council 1');
});

test('officer removes logo (with dismissible confirm) -> reverts to accessible fallback; runtime img error falls back cleanly; 320px fits', async () => {
  // Teacher T1 is still on trip screen; close trip to verify done screen also had logo1
  await T1.tap('#countedAll');
  await T1.tap('#back');
  await screenIs(T1, 'done');
  assert.equal((await topbarLogoInfo(T1))?.src, logo1, 'teacher done screen shows logo');

  // Runtime broken image error falls back cleanly to accessible fallback emblem
  await T1.evaluate(() => {
    const img = document.querySelector('.topbar .clogo img');
    img.dispatchEvent(new Event('error'));
  });
  const brokenFb = await topbarLogoInfo(T1);
  assert.equal(brokenFb?.kind, 'fallback', 'broken image replaced with fallback');
  assert.equal(brokenFb?.role, 'img');

  // Officer 2 dismisses remove confirmation -> logo stays
  await K2.tap('[data-ktab="settings"]');
  await K2.tap('#logoDel');
  await K2.waitForSelector('.sheet #sheetNo');
  await K2.tap('#sheetNo');
  await sleep(300);
  assert.equal((await topbarLogoInfo(K2))?.src, logo2, 'dismissing confirm keeps logo');

  // Officer 2 confirms removal -> officer, manager and teacher revert to accessible fallback
  await K2.tap('#logoDel');
  await K2.waitForSelector('.sheet #sheetOk');
  await hideToast(K2);
  await K2.tap('#sheetOk');
  await toastIs(K2, 'לוגו המועצה הוסר');

  for (const [label, page] of [['officer 2', K2], ['manager 2', M2], ['teacher 2', T2]]) {
    await until(async () => (await topbarLogoInfo(page))?.kind === 'fallback', `${label} reverted to fallback`);
  }

  // 320px viewport check for officer with 4 tabs + settings screen
  const S = await phone(BASE, { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await screenIs(S, 'welcome'); await S.tap('#asV');
  await screenIs(S, 'login');
  await S.fill('#em', `logo-k1-${uniq}@example.com`); await S.fill('#pw', 'secret123'); await S.tap('#go');
  await screenIs(S, 'kabat');
  for (const tab of ['dash', 'places', 'rep', 'settings']) {
    await S.tap(`[data-ktab="${tab}"]`);
    const overflow = await S.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(overflow <= 0, `320px officer tab ${tab} has no horizontal overflow (got ${overflow})`);
  }
  await S.ctx.close();

  for (const p of [K1, M1, T1, K2, M2, T2]) await p.ctx.close();
  assert.deepEqual(errors, []);
});
