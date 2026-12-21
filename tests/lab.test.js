// E2E tests for the DEV-only Scenario Lab (lab.html + lab.js).
// Verifies prod-blocking, deploy.js exclusion, flexible screen picker,
// real Firestore writes & rules enforcement, real alert HTTP transport,
// tenant isolation, one-click reset, and optional manual entry.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync, spawn } = require('node:child_process');
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright-core');

const ROOT = path.join(__dirname, '..');
const CHROME = process.env.CHROME || ['/home/ubuntu/.local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const { DEV_PROJECT_ID, PROD_PROJECT_ID } = require('../scripts/env-guard');

async function startStaticServer() {
  const port = 7060 + Math.floor(Math.random() * 80);
  const baseUrl = `http://127.0.0.1:${port}`;
  const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', ROOT], { stdio: 'ignore' });
  for (let i = 0; i < 40; i++) {
    try { if ((await fetch(`${baseUrl}/lab.html`)).ok) break; } catch {}
    await new Promise(r => setTimeout(r, 100));
  }
  return { baseUrl, server };
}

function startCaptureRelay() {
  const requests = [];
  const server = http.createServer((req, res) => {
    const corsHeaders = {
      'Access-Control-Allow-Origin': req.headers.origin || '*',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Ganim-Org',
    };
    if (req.method === 'OPTIONS') {
      res.writeHead(204, corsHeaders);
      res.end();
      return;
    }
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      let json = null;
      try { json = body ? JSON.parse(body) : null; } catch {}
      requests.push({
        method: req.method,
        url: req.url,
        auth: req.headers.authorization || '',
        org: req.headers['x-ganim-org'] || '',
        body: json || body,
      });
      // Mirror Worker tenant isolation: reject cross-tenant / stranger attempts logged in tenant_isolation
      const isCrossTenant = json?.sid?.startsWith('iso') || json?.sequence_id?.startsWith('iso');
      if (isCrossTenant) {
        res.writeHead(403, { ...corsHeaders, 'Content-Type': 'text/plain' });
        res.end('topic');
        return;
      }
      res.writeHead(200, { ...corsHeaders, 'Content-Type': 'text/plain' });
      res.end('ok');
    });
  });
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ url: `http://127.0.0.1:${port}/`, requests, close: () => new Promise(r => server.close(r)) });
    });
  });
}

test('lab.js refuses production hosts, deploy.js prod excludes lab files, and qa.html links to lab.html', async () => {
  const mod = await import('../lab.js');
  assert.equal(mod.isLabAllowed('ganim-app.web.app'), false);
  assert.equal(mod.isLabAllowed('gan-tiyulim-db.web.app'), false);
  assert.equal(mod.isLabAllowed('ganim-app-dev.web.app'), true);
  assert.equal(mod.isLabAllowed('127.0.0.1'), true);
  assert.throws(() => mod.assertDevOnly('ganim-app.web.app'), /SAFETY BLOCK/);
  assert.ok(mod.SCENARIOS.length >= 8);
  assert.ok(mod.SCREEN_PRESETS.length >= 6);

  const deploySrc = fs.readFileSync(path.join(ROOT, 'scripts', 'deploy.js'), 'utf8');
  assert.ok(deploySrc.includes("'lab.html'"));
  assert.ok(deploySrc.includes("'lab.js'"));

  const qaSrc = fs.readFileSync(path.join(ROOT, 'qa.html'), 'utf8');
  assert.ok(qaSrc.includes('href="lab.html"'));

  const prodDry = execFileSync(
    process.execPath,
    [path.join(ROOT, 'scripts', 'deploy.js'), 'prod', '--approve-prod', '--dry-run', '--skip-checks'],
    { env: { ...process.env, CONFIRM_PROD_DEPLOY: PROD_PROJECT_ID }, encoding: 'utf8', stdio: 'pipe' }
  );
  assert.ok(prodDry.includes('--config'));
  assert.ok(prodDry.includes('-P prod'));
});

test('lab.html blocks itself cleanly when resolved as PROD', async () => {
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
    await page.goto(`${baseUrl}/lab.html`);
    await page.waitForSelector('#prodBlocked:not([hidden])');
    assert.equal(await page.isHidden('#labApp'), true);
    assert.equal(await page.locator('iframe').count(), 0);
    await ctx.close();
  } finally {
    await browser?.close();
    server.kill();
  }
});

test('lab.html screen picker, one-click real scenarios, tenant isolation, reset, and collapsed manual entry work end-to-end', async () => {
  execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'seed-dev.js'), '--reset', '--confirm', '--json'], {
    env: { ...process.env, PROJECT: DEV_PROJECT_ID },
    encoding: 'utf8',
  });

  const { baseUrl, server } = await startStaticServer();
  const relay = await startCaptureRelay();
  let browser;
  const errors = [];
  try {
    browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    page.on('dialog', d => d.accept());

    await page.goto(`${baseUrl}/lab.html?fast=1&relay=${encodeURIComponent(relay.url)}`);
    await page.waitForSelector('#labApp:not([hidden])');

    // Manual entry starts collapsed
    assert.equal(await page.locator('#manualSection').getAttribute('open'), null);

    // Flexible screen picker: officer only -> manager only -> teacher only -> officer + manager
    await page.click('[data-screen-preset="officer_only"]');
    assert.equal(await page.locator('.screen-col iframe').count(), 1);
    await page.frameLocator('.screen-col iframe').first().locator('body[data-screen="kabat"]').waitFor({ timeout: 25000 });

    await page.click('[data-screen-preset="manager_only"]');
    assert.equal(await page.locator('.screen-col iframe').count(), 1);
    await page.frameLocator('.screen-col iframe').first().locator('body[data-screen="dash"]').waitFor({ timeout: 25000 });

    await page.click('[data-screen-preset="teacher_only"]');
    assert.equal(await page.locator('.screen-col iframe').count(), 1);
    await page.frameLocator('.screen-col iframe').first().locator('body[data-screen="home"]').waitFor({ timeout: 25000 });

    await page.click('[data-screen-preset="officer_manager"]');
    assert.equal(await page.locator('.screen-col iframe').count(), 2);
    const fOfficer = page.frameLocator('.screen-col iframe').nth(0);
    const fManager = page.frameLocator('.screen-col iframe').nth(1);
    await fOfficer.locator('body[data-screen="kabat"]').waitFor({ timeout: 25000 });
    await fManager.locator('body[data-screen="dash"]').waitFor({ timeout: 25000 });

    // Add & remove a 3rd custom screen
    await page.click('#addScreenBtn');
    assert.equal(await page.locator('.screen-col iframe').count(), 3);
    await page.locator('.screen-col').nth(2).locator('button[title="הסר מסך"]').click();
    assert.equal(await page.locator('.screen-col iframe').count(), 2);

    const runAndWait = async id => {
      await page.click(`[data-scenario="${id}"]`);
      await page.waitForFunction(() => {
        const b = document.querySelector('#resetBtn');
        return b && !b.disabled;
      }, null, { timeout: 25000 });
    };

    // 1. Late return scenario -> real trip visible on Officer & Manager boards + Worker POST
    await runAndWait('late_return');
    await fManager.locator('text=ספריית הבדיקה — איחור בחזרה').first().waitFor({ timeout: 15000 });
    await fOfficer.locator('text=ספריית הבדיקה — איחור בחזרה').first().waitFor({ timeout: 15000 });
    assert.ok(relay.requests.some(r => r.method === 'POST' && r.auth.startsWith('Bearer ') && r.org === 'devganalon01'));

    // 2. Stale GPS scenario -> real trip + 16m old loc + Worker POST
    const beforeStale = relay.requests.length;
    await runAndWait('stale_gps');
    await fManager.locator('text=גינת השכונה — GPS ישן').first().waitFor({ timeout: 15000 });
    assert.ok(relay.requests.slice(beforeStale).some(r => r.method === 'POST' && String(r.body?.title || '').includes('מיקום')));

    // 3. Fewer children scenario -> real trip + back < kids + Worker POST
    const beforeFew = relay.requests.length;
    await runAndWait('fewer_children');
    assert.ok(relay.requests.slice(beforeFew).some(r => r.method === 'POST' && String(r.body?.title || '').includes('פחות ילדים')));

    // 4. Attendance deadline scenario
    const beforeAtt = relay.requests.length;
    await runAndWait('attendance_deadline');
    assert.ok(relay.requests.slice(beforeAtt).some(r => r.method === 'POST' && String(r.body?.title || '').includes('נוכחות')));

    // 5. Officer manual ping scenario
    const beforePing = relay.requests.length;
    await runAndWait('officer_ping');
    assert.ok(relay.requests.slice(beforePing).some(r => r.method === 'POST' && String(r.body?.title || '').includes('הקב"ט')));

    // 6. Normal trip & clean return -> schedules POST and then DELETE cancels
    const beforeNorm = relay.requests.length;
    await runAndWait('normal_trip');
    const normReqs = relay.requests.slice(beforeNorm);
    assert.ok(normReqs.some(r => r.method === 'POST'));
    assert.ok(normReqs.some(r => r.method === 'DELETE'));

    // 7. Teacher removed mid-trip
    await runAndWait('teacher_removed');
    await fManager.locator('text=פארק — בדיקת הסרת גננת').first().waitFor({ timeout: 15000 });

    // 8. Tenant isolation check -> logs real Firestore permission-denied + Worker 403
    await runAndWait('tenant_isolation');
    const logText = await page.locator('#logBox').textContent();
    assert.ok(logText.includes('permission-denied'));
    assert.ok(logText.includes('Worker חסם (403'));

    // One-click Reset (with confirm dialog auto-accepted) -> cancels open trips and restores clean seed
    await page.click('#resetBtn');
    try {
      await page.waitForFunction(() => {
        const t = document.querySelector('#logBox')?.textContent || '';
        return t.includes('האיפוס הושלם!') || t.includes('שגיאה באיפוס');
      }, null, { timeout: 15000 });
    } catch (e) {
      const dump = await page.locator('#logBox').textContent();
      throw new Error(`Reset wait failed. Log:\n${dump}\nErr: ${e.message}`);
    }
    const postResetLog = await page.locator('#logBox').textContent();
    assert.ok(postResetLog.includes('האיפוס הושלם!'), `Expected reset success, got:\n${postResetLog}`);

    // Optional manual data entry: open collapsed <details> and add a real trip
    await page.click('#manualSection summary');
    await page.fill('#mtDest', 'טיול ידני מהמעבדה');
    await page.click('#mTripForm button[type="submit"]');
    await fManager.locator('text=טיול ידני מהמעבדה').first().waitFor({ timeout: 15000 });

    assert.deepEqual(errors, []);
    await ctx.close();
  } finally {
    await browser?.close();
    await relay.close();
    server.kill();
  }
});
