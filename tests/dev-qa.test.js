// E2E tests for the DEV-only 3-device manual QA screen (qa.html) and extended 2-gan x 3-teacher seed.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync, spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright-core');

const ROOT = path.join(__dirname, '..');
const CHROME = process.env.CHROME || ['/home/ubuntu/.local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const { DEV_PROJECT_ID, PROD_PROJECT_ID } = require('../scripts/env-guard');

async function startStaticServer() {
  const port = 6960 + Math.floor(Math.random() * 80);
  const baseUrl = `http://127.0.0.1:${port}`;
  const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', ROOT], { stdio: 'ignore' });
  for (let i = 0; i < 40; i++) {
    try { if ((await fetch(`${baseUrl}/qa.html`)).ok) break; } catch {}
    await new Promise(r => setTimeout(r, 100));
  }
  return { baseUrl, server };
}

test('dev-qa-personas refuses production hosts and deploy.js prod excludes QA files', async () => {
  const mod = await import('../dev-qa-personas.js');
  assert.equal(mod.isDevQaAllowed('ganim-app.web.app'), false);
  assert.equal(mod.isDevQaAllowed('gan-tiyulim-db.web.app'), false);
  assert.equal(mod.isDevQaAllowed('ganim-app-dev.web.app'), true);
  assert.equal(mod.isDevQaAllowed('127.0.0.1'), true);
  assert.equal(mod.DEV_QA_PERSONAS.length, 9);

  const deploySrc = fs.readFileSync(path.join(ROOT, 'scripts', 'deploy.js'), 'utf8');
  assert.ok(deploySrc.includes("'qa.html'"));
  assert.ok(deploySrc.includes("'dev-qa-personas.js'"));

  const prodDry = execFileSync(
    process.execPath,
    [path.join(ROOT, 'scripts', 'deploy.js'), 'prod', '--approve-prod', '--dry-run', '--skip-checks'],
    { env: { ...process.env, CONFIRM_PROD_DEPLOY: PROD_PROJECT_ID }, encoding: 'utf8', stdio: 'pipe' }
  );
  assert.ok(prodDry.includes('--config'));
  assert.ok(prodDry.includes('-P prod'));
});

test('qa.html blocks itself cleanly when resolved as PROD', async () => {
  const { baseUrl, server } = await startStaticServer();
  let browser;
  try {
    browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
    await ctx.route(/\/env-config\.js$/, async route => {
      const resp = await route.fetch();
      const body = (await resp.text()).replace(
        'export function resolveEnv(hostname = (typeof location !== \'undefined\' ? location.hostname : \'localhost\')) {',
        'export function resolveEnv(hostname = \'ganim-app.web.app\') { hostname = \'ganim-app.web.app\';'
      );
      await route.fulfill({ response: resp, body });
    });
    const page = await ctx.newPage();
    await page.goto(`${baseUrl}/qa.html`);
    await page.waitForSelector('#prodBlocked:not([hidden])');
    assert.equal(await page.isHidden('#qaApp'), true);
    assert.equal(await page.locator('iframe').count(), 0);
    await ctx.close();
  } finally {
    await browser?.close();
    server.kill();
  }
});

test('seed-dev creates 1 officer, 2 gans, 2 managers, and 3 personal-code teachers per gan; qa.html runs 3 distinct live users, syncs trips, switches users, splits and pops out', async () => {
  const raw = execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'seed-dev.js'), '--reset', '--confirm', '--json'], {
    env: { ...process.env, PROJECT: DEV_PROJECT_ID },
    encoding: 'utf8',
  });
  const seed = JSON.parse(raw);
  assert.equal(seed.daycares.length, 2);
  assert.equal(Object.keys(seed.daycares[0].teacherCodes).length, 3);
  assert.equal(Object.keys(seed.daycares[1].teacherCodes).length, 3);
  assert.equal(seed.daycares[1].rosters.length, 3);

  const { baseUrl, server } = await startStaticServer();
  let browser;
  const errors = [];
  try {
    browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(String(e)));

    await page.goto(`${baseUrl}/qa.html`);
    await page.waitForSelector('#qaApp:not([hidden])');
    assert.equal(await page.locator('.col iframe').count(), 3);

    const f1 = page.frameLocator('iframe[name="qa-device-1"]');
    const f2 = page.frameLocator('iframe[name="qa-device-2"]');
    const f3 = page.frameLocator('iframe[name="qa-device-3"]');

    // All 3 devices auto-sign-in simultaneously as 3 DIFFERENT users
    await f1.locator('body[data-screen="kabat"]').waitFor({ timeout: 25000 });
    await f2.locator('body[data-screen="dash"]').waitFor({ timeout: 25000 });
    // Teacher Rina has a seeded active trip -> active trip is restored from Firestore on boot
    await f3.locator('body[data-screen="trip"]').waitFor({ timeout: 25000 });

    // Frame 1 (Officer) sees BOTH daycares
    await f1.locator('text=מעון בדיקות אלון').first().waitFor({ timeout: 15000 });
    await f1.locator('text=מעון בדיקות רימון').first().waitFor({ timeout: 15000 });
    // Frame 2 (Manager Alon) sees Alon board
    await f2.locator('text=מעון בדיקות אלון').first().waitFor({ timeout: 15000 });
    // Frame 3 (Teacher Rina) is signed in as Rina; close her seeded active trip first
    await f3.locator('text=רינה (בדיקה)').first().waitFor({ timeout: 15000 });
    await f3.locator('#countedAll').click();
    await f3.locator('#back').click();
    await f3.locator('body[data-screen="done"]').waitFor({ timeout: 15000 });
    await f3.locator('#new').click();
    await f3.locator('body[data-screen="home"]').waitFor({ timeout: 15000 });

    // Verify real live cross-device Firestore sync: Rina starts a trip -> Manager & Officer see it live
    await f3.locator('[data-grp="תמר"]').click();
    await f3.locator('#dest').fill('גינת בדיקת 3 מכשירים');
    await f3.locator('#kids').fill('9');
    await f3.locator('#staff').fill('2');
    await f3.locator('#go').click();
    await f3.locator('.sheet #sheetOk').click();
    await f3.locator('body[data-screen="trip"]').waitFor({ timeout: 15000 });

    await f2.locator('text=גינת בדיקת 3 מכשירים').first().waitFor({ timeout: 15000 });
    await f1.locator('text=גינת בדיקת 3 מכשירים').first().waitFor({ timeout: 15000 });

    // Reloading teacher frame preserves her anonymous session & active trip (never stranded)
    await page.locator('.col[data-slot="3"] .btn-reload').click();
    await f3.locator('body[data-screen="trip"]').waitFor({ timeout: 20000 });
    await f3.locator('text=גינת בדיקת 3 מכשירים').first().waitFor({ timeout: 15000 });

    // Switch Frame 2 to Manager Rimon and Frame 3 to Teacher Tali (Rimon)
    await page.locator('.col[data-slot="2"] .user-select').selectOption('manager_rimon');
    await page.locator('.col[data-slot="3"] .user-select').selectOption('teacher_rimon_3');
    await f2.locator('body[data-screen="dash"]').waitFor({ timeout: 25000 });
    await f2.locator('text=מעון בדיקות רימון').first().waitFor({ timeout: 15000 });
    await f3.locator('body[data-screen="home"]').waitFor({ timeout: 25000 });
    await f3.locator('text=טלי (בדיקה)').first().waitFor({ timeout: 15000 });
    // Frame 1 is STILL signed in as Officer
    assert.equal(await f1.locator('body').getAttribute('data-screen'), 'kabat');

    // Split / single-device mode + wide toggle
    await page.click('#modeSplit');
    assert.equal(await page.evaluate(() => document.body.classList.contains('mode-split')), true);
    assert.equal(await page.locator('.col[data-slot="1"]').isVisible(), true);
    assert.equal(await page.locator('.col[data-slot="2"]').isVisible(), false);

    await page.click('#splitTabs .split-tab[data-slot="3"]');
    assert.equal(await page.locator('.col[data-slot="3"]').isVisible(), true);
    assert.equal(await page.locator('.col[data-slot="1"]').isVisible(), false);

    await page.click('#splitWideToggle');
    assert.equal(await page.evaluate(() => document.body.classList.contains('split-wide')), true);

    // Pop-out link opens an independent pre-signed-in tab (close qa.html first so local HTTP/1.1 emulator 6-socket limit isn't saturated)
    const popoutHref = await page.locator('.col[data-slot="3"] .btn-popout').getAttribute('href');
    assert.ok(popoutHref && popoutHref.includes('devslot=solo3_teacher_rimon_3') && popoutHref.includes('devuser=teacher_rimon_3'));
    await page.close();
    const soloPage = await ctx.newPage();
    soloPage.on('pageerror', e => errors.push(String(e)));
    await soloPage.goto(new URL(popoutHref, `${baseUrl}/qa.html`).href);
    await soloPage.locator('body[data-screen="home"]').waitFor({ timeout: 15000 });
    await soloPage.locator('text=טלי (בדיקה)').first().waitFor({ timeout: 15000 });

    assert.deepEqual(errors, []);
    await ctx.close();
  } finally {
    await browser?.close();
    server.kill();
  }
});
