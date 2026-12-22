// Visual and DOM checks for the warm, child-friendly redesign:
// soft warm palette, WCAG AA contrast, preserved urgency colors, rounded cards, friendly icons, RTL and mobile fit.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright-core');

const ROOT = path.join(__dirname, '..');
const PORT = 6900 + Math.floor(Math.random() * 200);
const BASE = `http://127.0.0.1:${PORT}/`;
const CHROME = process.env.CHROME || ['/home/ubuntu/.local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64');
let server, browser;

function hexToRgb(h) {
  const s = h.trim().replace('#', '');
  const n = s.length === 3 ? s.split('').map(c => c + c).join('') : s;
  return [0, 2, 4].map(i => parseInt(n.slice(i, i + 2), 16));
}
function luminance([r, g, b]) {
  const f = v => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function contrast(a, b) {
  const l1 = luminance(hexToRgb(a)), l2 = luminance(hexToRgb(b));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

before(async () => {
  server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '--directory', ROOT], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch {} await sleep(100); }
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
});
after(async () => { await browser?.close(); server?.kill(); });

test('warm child-friendly theme: palette contrast, urgency colors, rounded cards, icons, RTL and mobile fit', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, serviceWorkers: 'block' });
  await ctx.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 200, contentType: 'image/png', body: TILE }));
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));

  await p.goto(BASE + 'demo.html?free=1');
  const F = w => p.frameLocator(`.col[data-w="${w}"] iframe`);
  const until = async (fn, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (await fn().catch(() => false)) return true; return false; };
  assert.ok(await until(async () => await F('t').locator('body').getAttribute('data-screen') === 'home' && await F('m').locator('body').getAttribute('data-screen') === 'dash' && await F('k').locator('body').getAttribute('data-screen') === 'kabat'), 'demo phones ready');

  // Inspect CSS variables and computed contrast on teacher screen
  const vars = await F('t').locator(':root').evaluate(el => {
    const cs = getComputedStyle(el);
    const keys = ['--bg', '--card', '--ink', '--muted', '--brand', '--brand-ink', '--brand-soft', '--ok', '--ok-soft', '--warn', '--warn-soft', '--bad', '--bad-soft', '--r'];
    return Object.fromEntries(keys.map(k => [k, cs.getPropertyValue(k).trim()]));
  });

  // Childish sky background (blue dominant, light)
  const bgRgb = hexToRgb(vars['--bg']);
  assert.ok(bgRgb[2] > bgRgb[0] && bgRgb[2] >= 200, `background should be childish sky blue, got ${vars['--bg']}`);
  // Rounded cards
  assert.ok(parseInt(vars['--r'], 10) >= 18, `card radius should be friendly (>=18px), got ${vars['--r']}`);

  // WCAG AA contrast checks (>= 4.5:1)
  assert.ok(contrast(vars['--ink'], vars['--bg']) >= 7, 'ink on bg contrast');
  assert.ok(contrast(vars['--ink'], vars['--card']) >= 7, 'ink on card contrast');
  assert.ok(contrast(vars['--muted'], vars['--bg']) >= 4.5, 'muted on bg contrast');
  assert.ok(contrast(vars['--muted'], vars['--card']) >= 4.5, 'muted on card contrast');
  assert.ok(contrast('#ffffff', vars['--brand']) >= 4.5, 'white on brand contrast');
  assert.ok(contrast(vars['--brand-ink'], vars['--brand-soft']) >= 4.5, 'brand-ink on brand-soft contrast');
  assert.ok(contrast('#ffffff', vars['--ok']) >= 4.5, 'white on ok contrast');
  assert.ok(contrast('#ffffff', vars['--warn']) >= 4.5, 'white on warn contrast');
  assert.ok(contrast('#ffffff', vars['--bad']) >= 4.5, 'white on bad contrast');
  assert.ok(contrast(vars['--ok'], vars['--ok-soft']) >= 4.5, 'ok on ok-soft contrast');
  assert.ok(contrast(vars['--warn'], vars['--warn-soft']) >= 4.5, 'warn on warn-soft contrast');
  assert.ok(contrast(vars['--bad'], vars['--bad-soft']) >= 4.5, 'bad on bad-soft contrast');

  // Distinct urgency colors vs brand
  assert.equal(new Set([vars['--brand'], vars['--ok'], vars['--warn'], vars['--bad']]).size, 4, 'brand and urgency colors must be distinct');

  // Check RTL, clear cards, friendly icons, and no horizontal overflow on all three phones
  for (const [w, label] of [['t', 'teacher'], ['m', 'manager'], ['k', 'officer']]) {
    const info = await F(w).locator('html').evaluate(html => {
      const card = document.querySelector('.card, .gc, .rl, .strip');
      const cs = card ? getComputedStyle(card) : null;
      const duotoneIcons = document.querySelectorAll('svg [fill-opacity]').length;
      return {
        dir: html.getAttribute('dir'),
        lang: html.getAttribute('lang'),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        radius: cs ? parseFloat(cs.borderRadius) : 0,
        shadow: cs ? cs.boxShadow : 'none',
        duotoneIcons,
      };
    });
    assert.equal(info.dir, 'rtl', `${label} dir=rtl`);
    assert.equal(info.lang, 'he', `${label} lang=he`);
    assert.ok(info.overflow <= 1, `${label} no horizontal overflow (got ${info.overflow})`);
    assert.ok(info.radius >= 18, `${label} rounded cards (got ${info.radius}px)`);
    assert.notEqual(info.shadow, 'none', `${label} clear card shadow`);
    assert.ok(info.duotoneIcons > 0, `${label} friendly duotone SVG icons rendered`);
  }

  // Trigger late urgency state and verify red urgency card renders distinctly
  await F('t').locator('[data-grp="בוגרים"]').click();
  await F('t').locator('#dest').fill('גינת הפרחים');
  await F('t').locator('#kids').fill('12');
  await F('t').locator('#staff').fill('2');
  await F('t').locator('#go').click();
  await F('t').locator('.sheet #sheetOk').click();
  assert.ok(await until(async () => await F('t').locator('body').getAttribute('data-screen') === 'trip'), 'teacher entered trip screen');
  await p.click('#late');
  assert.ok(await until(async () => await F('m').locator('.strip.red').count() > 0 && await F('k').locator('.strip.red').count() > 0), 'red urgency strip on boards');

  // Welcome screen emblem check
  await p.goto(BASE + 'demo.html');
  assert.ok(await until(async () => await F('t').locator('body').getAttribute('data-screen') === 'welcome'), 'welcome screen loaded');
  const logoOk = await F('t').locator('.logo img').evaluate(img => img.complete && img.naturalWidth > 0);
  assert.ok(logoOk, 'welcome screen friendly icon emblem loads');

  assert.deepEqual(errors, []);
  await ctx.close();
});
