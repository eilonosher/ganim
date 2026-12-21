#!/usr/bin/env node
// Multi-device acceptance harness for ganim DEV environment.
// Launches 4 simultaneous browser roles (Officer, Manager, Teacher 1 Android, Teacher 2 Android)
// + optional attached Android emulator(s) via adb, verifying live sync and ntfy push alerts
// without touching real garden data or production.
//
// Usage:
//   firebase emulators:exec --only auth,firestore --project gan-tiyulim-dev "node scripts/acceptance.js --local"
//   node scripts/acceptance.js --url=https://ganim-app-dev.web.app --seed-file=.dev-seed-output.json
//   node scripts/acceptance.js --local --android
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');
const { chromium, devices } = require('playwright-core');
const { DEV_PROJECT_ID, assertNotProduction } = require('./env-guard');

const ROOT = path.join(__dirname, '..');
const ARGS = process.argv.slice(2);
const LOCAL = ARGS.includes('--local') || !ARGS.some(a => a.startsWith('--url='));
const WITH_ANDROID = ARGS.includes('--android');
const URL_ARG = (ARGS.find(a => a.startsWith('--url=')) || '').slice('--url='.length);
const SEED_FILE_ARG = (ARGS.find(a => a.startsWith('--seed-file=')) || '').slice('--seed-file='.length);
const CHROME = process.env.CHROME || ['/home/ubuntu/.local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));

const sleep = ms => new Promise(r => setTimeout(r, ms));
const plain = s => String(s).replace(/[\u2066-\u2069]/g, '');
const screenIs = (p, s) => p.waitForFunction(x => document.body.dataset.screen === x, s, { timeout: 20000 });
async function until(fn, what, ms = 20000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = await fn();
    if (v) return v;
    await sleep(200);
  }
  throw new Error('timed out: ' + what);
}

function getAdbDevices() {
  try {
    const out = execFileSync('adb', ['devices'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return out.split('\n').slice(1).map(l => l.trim().split(/\s+/)).filter(parts => parts[1] === 'device').map(parts => parts[0]);
  } catch {
    return [];
  }
}

async function runAndroidCheck(baseUrl, port) {
  const serials = getAdbDevices();
  if (!serials.length) {
    console.log('[android] No adb device/emulator attached. To include an Android emulator, start an AVD and re-run with --android.');
    return { attached: 0 };
  }
  const androidUrl = LOCAL ? `http://10.0.2.2:${port}/install.html` : `${baseUrl.replace(/\/$/, '')}/install.html`;
  for (const serial of serials) {
    console.log(`[android:${serial}] Opening ${androidUrl}`);
    execFileSync('adb', ['-s', serial, 'shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', androidUrl], { stdio: 'inherit' });
    await sleep(2500);
    const shotPath = path.join(ROOT, `acceptance-android-${serial.replace(/[^a-zA-Z0-9_-]/g, '_')}.png`);
    const png = execFileSync('adb', ['-s', serial, 'exec-out', 'screencap', '-p']);
    fs.writeFileSync(shotPath, png);
    console.log(`[android:${serial}] Saved screenshot to ${path.basename(shotPath)}`);
  }
  return { attached: serials.length };
}

async function launchRole(browser, { name, device, url, mockNtfy }) {
  const ctx = await browser.newContext({ ...device, serviceWorkers: 'block', acceptDownloads: true });
  const net = { ntfy: [], wa: [] };
  if (mockNtfy) {
    await ctx.route(/ntfy\.sh/, async r => {
      const q = r.request();
      net.ntfy.push({ method: q.method(), url: q.url(), body: q.postData(), headers: q.headers() });
      await r.fulfill({ status: 200, body: '', headers: { 'access-control-allow-origin': '*' } });
    });
  }
  await ctx.route(/wa\.me|whatsapp/, r => {
    net.wa.push(decodeURIComponent(r.request().url()));
    return r.fulfill({ body: 'whatsapp-mock', contentType: 'text/html' });
  });
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on('dialog', d => d.accept());
  page.on('pageerror', e => pageErrors.push(e.message));
  await page.goto(url);
  return { name, ctx, page, net, pageErrors };
}

async function signInRole(page, email, password, pickDaycareName = null) {
  await screenIs(page, 'welcome');
  await page.click('#asM');
  await screenIs(page, 'login');
  await page.fill('#em', email);
  await page.fill('#pw', password);
  await page.click('#go');
  if (pickDaycareName) {
    await screenIs(page, 'orgs');
    await page.locator('[data-o]', { hasText: pickDaycareName }).click();
  }
  await screenIs(page, 'dash');
  await page.waitForSelector('#grpBoard');
}

async function main() {
  const port = 6100 + Math.floor(Math.random() * 700);
  const baseUrl = LOCAL ? `http://127.0.0.1:${port}` : URL_ARG.replace(/\/$/, '');

  // HARD SAFETY CHECK — never run acceptance against production
  assertNotProduction({
    projectId: DEV_PROJECT_ID,
    url: baseUrl,
    action: 'multi-device acceptance harness',
  });

  let server;
  let browser;
  try {
    if (LOCAL) {
      server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', ROOT], { stdio: 'ignore' });
      for (let i = 0; i < 50; i++) {
        try { if ((await fetch(baseUrl)).ok) break; } catch {}
        await sleep(100);
      }
    }

    let seed;
    if (LOCAL) {
      const raw = execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'seed-dev.js'), '--reset', '--confirm', '--json'], {
        env: { ...process.env, APP_URL: baseUrl, PROJECT: DEV_PROJECT_ID },
        encoding: 'utf8',
      });
      seed = JSON.parse(raw);
    } else {
      const sf = SEED_FILE_ARG || path.join(ROOT, '.dev-seed-output.json');
      if (!fs.existsSync(sf)) {
        throw new Error(`Seed summary file not found at ${sf}. Run scripts/seed-dev.js --target=dev first.`);
      }
      seed = JSON.parse(fs.readFileSync(sf, 'utf8'));
    }

    browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });

    const alon = seed.daycares[0];
    const teacherInvite = alon.teacherInviteUrl.replace(/^https?:\/\/[^/]+/, baseUrl);

    // 1. Verify Android install landing page on an Android Pixel device context
    const installRole = await launchRole(browser, {
      name: 'android-install',
      device: devices['Pixel 5'],
      url: `${baseUrl}/install.html`,
      mockNtfy: LOCAL,
    });
    const devicePill = await installRole.page.textContent('#devicePill');
    assert.ok(devicePill.includes('Android'), `Expected Android detection on install.html, got: ${devicePill}`);
    const bannerText = await installRole.page.textContent('#envBanner');
    assert.ok(bannerText.includes('DEV'), `Expected DEV banner on install.html, got: ${bannerText}`);
    await installRole.ctx.close();

    // 2. Launch Officer (Desktop) + Manager (iPhone 13) + Teacher 1 (Pixel 5) + Teacher 2 (Pixel 5)
    const officer = await launchRole(browser, { name: 'officer', device: devices['Desktop Chrome'], url: baseUrl, mockNtfy: LOCAL });
    const manager = await launchRole(browser, { name: 'manager', device: devices['iPhone 13'], url: baseUrl, mockNtfy: LOCAL });
    const teacher1 = await launchRole(browser, { name: 'teacher1', device: devices['Pixel 5'], url: teacherInvite, mockNtfy: LOCAL });
    const teacher2 = await launchRole(browser, { name: 'teacher2', device: devices['Pixel 5'], url: teacherInvite, mockNtfy: LOCAL });

    // Sign in Officer (multi-daycare picker -> Alon) and Manager (single daycare -> Alon)
    await Promise.all([
      signInRole(officer.page, seed.accounts.officer.email, seed.accounts.officer.password, alon.name),
      signInRole(manager.page, seed.accounts.manager.email, seed.accounts.manager.password),
    ]);

    // Verify Manager sees seeded active + overdue trips on dashboard
    await until(async () => {
      const txt = plain(await manager.page.textContent('.db'));
      return txt.includes('פארק הדוגמה (DEV)') && txt.includes('ספריית הבדיקה (DEV)') && txt.includes('מאחרים לחזור');
    }, 'manager sees seeded DEV trips and late alert on dashboard');

    // Teacher 1 picks her name and starts a new trip for group 'תמר'
    await screenIs(teacher1.page, 'pick');
    await teacher1.page.locator('.name', { hasText: 'רינה (בדיקה)' }).tap();
    await screenIs(teacher1.page, 'home');
    await teacher1.page.locator('[data-grp]', { hasText: 'תמר' }).tap();
    await teacher1.page.fill('#dest', 'גן הבדיקה המשותף');
    await teacher1.page.fill('#kids', '11');
    await teacher1.page.fill('#staff', '2');
    await teacher1.page.tap('#go');
    await until(() => teacher1.net.wa.length > 0, 'teacher1 WhatsApp message triggered');
    await teacher1.page.goBack();
    await screenIs(teacher1.page, 'trip');

    // Verify live sync to both Manager and Officer devices
    await until(async () => plain(await manager.page.textContent('#grpBoard')).includes('גן הבדיקה המשותף'), 'manager sees teacher1 live trip');
    await until(async () => plain(await officer.page.textContent('#grpBoard')).includes('גן הבדיקה המשותף'), 'officer sees teacher1 live trip');

    // Verify isolated DEV ntfy push notification was scheduled on gandevtopic... (never prod 'gan...')
    if (LOCAL) {
      await until(
        () => teacher1.net.ntfy.some(r => r.method === 'POST' && String(r.body || '').includes('gandevtopic000000000001')),
        'DEV ntfy push scheduled'
      );
    }

    // Teacher 2 joins on a second Android device and picks her name
    await screenIs(teacher2.page, 'pick');
    await teacher2.page.locator('.name', { hasText: 'יעל (בדיקה)' }).tap();
    await screenIs(teacher2.page, 'home');

    // Teacher 1 reports return with 1 missing child -> triggers urgent DEV ntfy alert to manager
    await teacher1.page.fill('#kidsBack', '10');
    await teacher1.page.tap('#back');
    await until(() => teacher1.net.wa.length >= 2, 'teacher1 return WhatsApp triggered');
    await teacher1.page.goBack();
    await screenIs(teacher1.page, 'done');
    if (LOCAL) {
      await until(
        () => teacher1.net.ntfy.some(r => {
          if (r.method !== 'POST' || !r.body) return false;
          try {
            const p = JSON.parse(r.body);
            return p.topic === 'gandevtopic000000000001m' && String(p.title || '').includes('פחות ילדים');
          } catch { return false; }
        }),
        'urgent missing-child DEV ntfy alert sent to manager topic'
      );
    }

    const allErrors = [...officer.pageErrors, ...manager.pageErrors, ...teacher1.pageErrors, ...teacher2.pageErrors];
    assert.deepEqual(allErrors, [], `Unexpected page errors: ${allErrors.join('; ')}`);

    let androidResult = { attached: 0 };
    if (WITH_ANDROID) {
      androidResult = await runAndroidCheck(baseUrl, port);
    }

    console.log(JSON.stringify({
      ok: true,
      mode: LOCAL ? 'local-emulator' : 'live-dev',
      baseUrl,
      project: DEV_PROJECT_ID,
      rolesVerified: ['android-install', 'officer', 'manager', 'teacher1', 'teacher2'],
      ntfyDevNotificationsObserved: LOCAL ? teacher1.net.ntfy.length : 'live-ntfy',
      androidDevicesChecked: androidResult.attached,
    }, null, 2));

    await Promise.all([officer.ctx.close(), manager.ctx.close(), teacher1.ctx.close(), teacher2.ctx.close()]);
  } finally {
    await browser?.close();
    server?.kill();
  }
}

main().catch(err => {
  console.error(err.stack || err.message || err);
  process.exit(1);
});
