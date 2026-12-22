#!/usr/bin/env node
// Generates app icon PNGs (PWA + Android mipmap/adaptive foreground) from the
// single text source assets/icon-pngs.json (base64), so icon updates stay
// reviewable as text. Run before hosting deploy and Android builds.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'icon-pngs.json'), 'utf8'));
for (const [rel, b64] of Object.entries(data)) {
  const dest = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, Buffer.from(b64, 'base64'));
}
console.log(`Generated ${Object.keys(data).length} icon PNGs`);
