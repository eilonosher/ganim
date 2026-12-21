// Tests for DEV/PROD environment isolation, safety guards, seed script, Android config, and DEV install page.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync, spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const { chromium, devices } = require('playwright-core');

const ROOT = path.join(__dirname, '..');
const CHROME = process.env.CHROME || ['/home/ubuntu/.local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const { PROD_PROJECT_ID, DEV_PROJECT_ID, PROD_API_KEY, assertNotProduction, isProductionTarget } = require('../scripts/env-guard');
const { loadAndroidConfig, validateBuildAllowed, formatGradleArgs } = require('../scripts/android-env');

test('env-config resolves localhost, 127.*, 10.0.2.2, DEV and unknown hosts safely away from PROD', async () => {
  const mod = await import('../env-config.js');

  for (const h of ['localhost', '127.0.0.1', '127.0.0.2', '10.0.2.2']) {
    const env = mod.resolveEnv(h);
    assert.equal(env.name, 'emulator', h);
    assert.equal(env.isProd, false);
    assert.equal(env.firebase.projectId, DEV_PROJECT_ID);
    assert.ok(env.emulators);
  }

  for (const h of ['ganim-app-dev.web.app', 'ganim-app-dev--pr-42.web.app', 'preview.example.com']) {
    const env = mod.resolveEnv(h);
    assert.equal(env.name, 'dev', h);
    assert.equal(env.isProd, false);
    assert.equal(env.firebase.projectId, DEV_PROJECT_ID);
    assert.equal(env.ntfyPrefix, 'gandev');
  }

  for (const h of ['ganim-app.web.app', 'gan-tiyulim-db.web.app']) {
    const env = mod.resolveEnv(h);
    assert.equal(env.name, 'prod', h);
    assert.equal(env.isProd, true);
    assert.equal(env.firebase.projectId, PROD_PROJECT_ID);
    assert.equal(env.ntfyPrefix, 'gan');
  }
});

test('env-guard blocks all production targets, prod API key, and non-dev projects', () => {
  assert.equal(isProductionTarget({ projectId: PROD_PROJECT_ID }), true);
  assert.equal(isProductionTarget({ url: 'https://ganim-app.web.app' }), true);
  assert.equal(isProductionTarget({ apiKey: PROD_API_KEY }), true);
  assert.equal(isProductionTarget({ projectId: DEV_PROJECT_ID, url: 'https://ganim-app-dev.web.app' }), false);

  assert.throws(() => assertNotProduction({ projectId: PROD_PROJECT_ID, action: 'seed' }), /SAFETY BLOCK/);
  assert.throws(() => assertNotProduction({ url: 'https://ganim-app.web.app', action: 'acceptance' }), /SAFETY BLOCK/);
  assert.throws(() => assertNotProduction({ projectId: DEV_PROJECT_ID, apiKey: PROD_API_KEY, action: 'seed' }), /SAFETY BLOCK/);
  assert.throws(() => assertNotProduction({ projectId: 'some-other-project', action: 'seed' }), /SAFETY BLOCK/);
  assert.doesNotThrow(() => assertNotProduction({ projectId: DEV_PROJECT_ID, url: 'https://ganim-app-dev.web.app', action: 'seed' }));
});

test('seed-dev and deploy scripts enforce production safety gates', () => {
  assert.throws(
    () => execFileSync(process.execPath, [path.join(ROOT, 'scripts/seed-dev.js')], {
      env: { ...process.env, PROJECT: PROD_PROJECT_ID },
      stdio: 'pipe',
    }),
    /SAFETY BLOCK/
  );

  assert.throws(
    () => execFileSync(process.execPath, [path.join(ROOT, 'scripts/seed-dev.js'), '--reset'], {
      env: { ...process.env, PROJECT: DEV_PROJECT_ID },
      stdio: 'pipe',
    }),
    /Refusing --reset without --confirm/
  );

  assert.throws(
    () => execFileSync(process.execPath, [path.join(ROOT, 'scripts/seed-dev.js'), '--target=dev'], {
      env: { ...process.env, PROJECT: DEV_PROJECT_ID, DEV_FIREBASE_API_KEY: '', GOOGLE_TOKEN: 'dummy' },
      stdio: 'pipe',
    }),
    /Missing DEV_FIREBASE_API_KEY/
  );

  assert.equal(fs.readFileSync(path.join(ROOT, 'scripts/seed-dev.js'), 'utf8').includes('AIza'), false);

  assert.throws(
    () => execFileSync(process.execPath, [path.join(ROOT, 'scripts/deploy.js'), 'prod', '--dry-run'], {
      env: { ...process.env, CONFIRM_PROD_DEPLOY: '' },
      stdio: 'pipe',
    }),
    /SAFETY BLOCK/
  );

  const devDry = execFileSync(process.execPath, [path.join(ROOT, 'scripts/deploy.js'), 'dev', '--dry-run', '--skip-checks'], {
    encoding: 'utf8',
    stdio: 'pipe',
  });
  assert.ok(devDry.includes('firebase deploy --only hosting,firestore:rules,firestore:indexes -P dev'));
});

test('android-env defaults to dev and blocks unsigned prod builds', () => {
  const def = loadAndroidConfig();
  assert.equal(def.env, 'dev');
  assert.equal(def.appUrl, 'https://ganim-app-dev.web.app');
  assert.equal(def.applicationIdSuffix, '.dev');
  assert.ok(formatGradleArgs(def).includes('-PappUrl=https://ganim-app-dev.web.app'));

  const prod = loadAndroidConfig('prod');
  assert.throws(() => validateBuildAllowed(prod, {}), /SAFETY BLOCK/);
  assert.equal(validateBuildAllowed(prod, { ANDROID_KEYSTORE_PATH: '/k.jks', ANDROID_KEY_ALIAS: 'rel' }), true);
});

test('seed-dev seeds fake council, logo, officer, manager, rosters, attendance, alerts, trips, GPS loc and ntfy topics against DEV emulator', async () => {
  const raw = execFileSync(process.execPath, [path.join(ROOT, 'scripts/seed-dev.js'), '--reset', '--confirm', '--json'], {
    env: { ...process.env, PROJECT: DEV_PROJECT_ID },
    encoding: 'utf8',
  });
  const s = JSON.parse(raw);
  assert.equal(s.project, DEV_PROJECT_ID);
  assert.equal(s.council.id, 'devcouncil01');
  assert.equal(s.council.hasLogo, true);
  assert.ok(s.accounts.officer.email.endsWith('@ganim-dev.test'));
  assert.ok(s.accounts.manager.email.endsWith('@ganim-dev.test'));
  assert.equal(s.daycares.length, 2);
  assert.ok(s.daycares[0].notificationTopics.manager.includes('gandevtopic'));
  assert.equal(s.daycares[0].activeTrips.length, 2);
  assert.deepEqual(s.daycares[0].activeTripLocs, ['devtripactive01']);
  assert.equal(s.daycares[0].rosters.length, 3);
  assert.equal(s.daycares[0].attendanceDocs.length, 2);
  assert.deepEqual(s.daycares[0].alertPolicies.sort(), ['attendance', 'fewer_children', 'late_return', 'stale_gps']);

  // Verify seeded roster entries use { id, n } objects and attendance marks are keyed by child ID (as app.js attStats requires)
  const fsBase = `http://127.0.0.1:8085/v1/projects/${DEV_PROJECT_ID}/databases/(default)/documents`;
  const rDoc = await (await fetch(`${fsBase}/orgs/${s.daycares[0].oid}/rosters/${s.daycares[0].rosters[0]}`, {
    headers: { Authorization: 'Bearer owner' },
  })).json();
  const kids = rDoc.fields.kids.arrayValue.values.map(v => ({
    id: v.mapValue.fields.id.stringValue,
    n: v.mapValue.fields.n.stringValue,
  }));
  assert.equal(kids.length, 4);
  assert.equal(kids[0].id, 'kdev01');
  const aDoc = await (await fetch(`${fsBase}/orgs/${s.daycares[0].oid}/attendance/${s.daycares[0].attendanceDocs[0]}`, {
    headers: { Authorization: 'Bearer owner' },
  })).json();
  const markKeys = Object.keys(aDoc.fields.marks.mapValue.fields).sort();
  assert.deepEqual(markKeys, kids.map(k => k.id).sort());
});

test('install.html detects Android, shows DEV banner & Hebrew OEM steps, and disables an unpublished APK and links the published release APK', async () => {
  const port = 6850 + Math.floor(Math.random() * 100);
  const baseUrl = `http://127.0.0.1:${port}`;
  const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', ROOT], { stdio: 'ignore' });
  let browser;
  try {
    for (let i = 0; i < 40; i++) {
      try { if ((await fetch(`${baseUrl}/install.html`)).ok) break; } catch {}
      await new Promise(r => setTimeout(r, 100));
    }
    browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
    const ctx = await browser.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' });
    const real = JSON.parse(fs.readFileSync(path.join(ROOT, 'apk', 'dev-apk.json'), 'utf8'));
    let manifest = { ...real, available: false };
    await ctx.route(/\/apk\/dev-apk\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(manifest) }));
    const page = await ctx.newPage();
    await page.goto(`${baseUrl}/install.html`);
    await page.waitForFunction(() => document.getElementById('downloadBtn')?.textContent.includes('עדיין לא פורסם'));
    assert.equal(await page.getAttribute('#downloadBtn', 'href'), null);

    assert.ok((await page.textContent('#devicePill')).includes('Android'));
    assert.ok((await page.textContent('#envBanner')).includes('DEV'));
    assert.equal(await page.getAttribute('#downloadBtn', 'aria-disabled'), 'true');
    assert.ok((await page.textContent('#androidSteps')).includes('Samsung'));
    assert.ok((await page.textContent('#androidSteps')).includes('Xiaomi'));

    manifest = real;
    await page.reload();
    await page.waitForFunction(() => document.getElementById('downloadBtn')?.hasAttribute('aria-disabled') === false);
    assert.equal(real.signedType, 'release');
    assert.equal(await page.getAttribute('#downloadBtn', 'href'), real.url);
    assert.match(real.url, /^https:\/\/github\.com\/eilonosher\/ganim\/releases\/download\//);

    // IT / security transparency: publisher, full SHA-256, version, permissions, honest unknown-sources copy
    const secText = await page.textContent('#androidSecurityCard');
    assert.ok(secText.includes('אילון אושר'), 'publisher named');
    assert.ok(secText.includes(real.sha256), 'full 64-char SHA-256 displayed');
    assert.ok(secText.includes(real.versionName), 'version displayed');
    assert.ok(secText.includes('ACCESS_FINE_LOCATION') && secText.includes('FOREGROUND_SERVICE_LOCATION') && secText.includes('POST_NOTIFICATIONS'), 'permissions explained');
    assert.ok(secText.includes('ACCESS_BACKGROUND_LOCATION'), 'explicitly notes no background location');
    const stepsText = await page.textContent('#androidSteps');
    assert.equal(stepsText.includes('הורד בכל זאת'), false, 'no scary ignore-warning phrasing');
    assert.equal(stepsText.includes('אני מודע לסיכונים'), false, 'no blind risk-acknowledgement phrasing');
    assert.ok(stepsText.includes('לכבות'), 'advises turning unknown-sources back off');
    await ctx.close();

    // iPhone visitors see add-to-home-screen steps ONLY (never APK download or Android steps)
    const iosCtx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
    const iosPage = await iosCtx.newPage();
    await iosPage.goto(`${baseUrl}/install.html`);
    assert.equal(await iosPage.locator('#iosSteps').isVisible(), true, 'iPhone sees Safari add-to-home-screen steps');
    assert.equal(await iosPage.locator('#apkArea').isVisible(), false, 'iPhone does not see APK download');
    assert.equal(await iosPage.locator('#androidSteps').isVisible(), false, 'iPhone does not see Android steps');
    assert.equal(await iosPage.locator('#androidSecurityCard').isVisible(), false, 'iPhone does not see Android APK security card');
    assert.ok((await iosPage.locator('body').innerText()).includes('הוספה למסך הבית'));
    assert.equal((await iosPage.locator('body').innerText()).includes('APK'), false, 'iPhone visible copy does not mention APK');
    await iosCtx.close();

    // Desktop visitors do not see APK download or Android steps
    const deskCtx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
    const deskPage = await deskCtx.newPage();
    await deskPage.goto(`${baseUrl}/install.html`);
    assert.equal(await deskPage.locator('#apkArea').isVisible(), false, 'Desktop does not see APK download');
    assert.equal(await deskPage.locator('#androidSteps').isVisible(), false, 'Desktop does not see Android steps');
    assert.equal(await deskPage.locator('#iosSteps').isVisible(), false, 'Desktop does not see iPhone steps');
    assert.equal(await deskPage.locator('#nonAndroidNote').isVisible(), true, 'Desktop sees guidance note');
    await deskCtx.close();
  } finally {
    await browser?.close();
    server.kill();
  }
});
