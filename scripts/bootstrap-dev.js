#!/usr/bin/env node
// One-time idempotent provisioning script for the isolated Firebase DEV project (gan-tiyulim-dev).
// Verified against Firebase CLI v15 help (`firebase <cmd> --help`).
// Never touches production (gan-tiyulim-db).
//
// Prerequisites:
//   firebase login   (or GOOGLE_APPLICATION_CREDENTIALS with Firebase Admin + Project Creator permissions)
//
// Usage:
//   node scripts/bootstrap-dev.js --dry-run   # preview exact commands
//   node scripts/bootstrap-dev.js             # create/configure DEV project & deploy DEV
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { DEV_PROJECT_ID, assertNotProduction } = require('./env-guard');

const DRY_RUN = process.argv.includes('--dry-run');
const DEV_SITE = 'ganim-app-dev';
const DEV_LOCATION = process.env.DEV_FIRESTORE_LOCATION || 'eur3';
const ROOT = path.join(__dirname, '..');

assertNotProduction({
  projectId: DEV_PROJECT_ID,
  url: `https://${DEV_SITE}.web.app`,
  action: 'bootstrap-dev',
});

function runFirebase(args, { allowFail = false } = {}) {
  const pretty = `firebase ${args.join(' ')}`;
  if (DRY_RUN) {
    console.log(`[dry-run] ${pretty}`);
    return '';
  }
  console.log(`> ${pretty}`);
  try {
    return execFileSync('firebase', args, { cwd: ROOT, encoding: 'utf8', stdio: ['inherit', 'pipe', 'pipe'] });
  } catch (err) {
    const stderr = String(err.stderr || '');
    const stdout = String(err.stdout || '');
    if (allowFail) {
      console.log(`  (already exists or skipped: ${(stderr || stdout).trim().split('\n')[0]})`);
      return stdout;
    }
    throw new Error(`${pretty} failed:\n${stderr || stdout || err.message}`);
  }
}

function updateDevWebConfig(sdkJson) {
  const envFile = path.join(ROOT, 'env-config.js');
  let src = fs.readFileSync(envFile, 'utf8');
  const blockRe = /export const DEV_FIREBASE_CONFIG = Object\.freeze\(\{[\s\S]*?\}\);/;
  const replacement = [
    'export const DEV_FIREBASE_CONFIG = Object.freeze({',
    `  apiKey: ${JSON.stringify(sdkJson.apiKey)},`,
    `  authDomain: ${JSON.stringify(sdkJson.authDomain || `${DEV_PROJECT_ID}.firebaseapp.com`)},`,
    `  projectId: DEV_PROJECT_ID,`,
    `  appId: ${JSON.stringify(sdkJson.appId)},`,
    '});',
  ].join('\n');
  if (!blockRe.test(src)) {
    throw new Error('Could not find DEV_FIREBASE_CONFIG block in env-config.js');
  }
  src = src.replace(blockRe, replacement);
  fs.writeFileSync(envFile, src);
  console.log('Updated DEV_FIREBASE_CONFIG in env-config.js');
}

function main() {
  // 1. Create Firebase DEV project (idempotent if already created)
  runFirebase(['projects:create', DEV_PROJECT_ID, '--display-name', 'Ganim DEV'], { allowFail: true });

  // 2. Create default Firestore database in DEV project
  runFirebase([
    'firestore:databases:create', '(default)',
    '--project', DEV_PROJECT_ID,
    '--location', DEV_LOCATION,
    '--edition', 'standard',
  ], { allowFail: true });

  // 3. Create dedicated DEV Hosting site
  runFirebase(['hosting:sites:create', DEV_SITE, '--project', DEV_PROJECT_ID], { allowFail: true });

  // 4. Create Web App in DEV project
  runFirebase(['apps:create', 'WEB', 'ganim-dev-web', '--project', DEV_PROJECT_ID], { allowFail: true });

  // 5. Fetch Web SDK config and write into env-config.js
  if (!DRY_RUN) {
    const raw = runFirebase(['apps:sdkconfig', 'WEB', '--project', DEV_PROJECT_ID, '--json']);
    const parsed = JSON.parse(raw);
    const sdk = parsed?.result?.sdkConfig || parsed?.sdkConfig || parsed;
    if (!sdk?.apiKey || !sdk?.appId) {
      throw new Error(`Could not extract apiKey/appId from firebase apps:sdkconfig output: ${raw}`);
    }
    updateDevWebConfig(sdk);
  } else {
    console.log(`[dry-run] firebase apps:sdkconfig WEB --project ${DEV_PROJECT_ID} --json -> update env-config.js`);
  }

  // 6. Deploy rules, indexes, and hosting to DEV only
  runFirebase(['deploy', '--only', 'hosting,firestore:rules,firestore:indexes', '--project', DEV_PROJECT_ID]);

  console.log(`\nDEV bootstrap complete! DEV URL: https://${DEV_SITE}.web.app`);
  console.log(`Install page: https://${DEV_SITE}.web.app/install.html`);
  console.log('Next: Enable Email/Password and Anonymous providers in Firebase Console -> Authentication for gan-tiyulim-dev.');
}

try {
  main();
} catch (err) {
  console.error(err.message || err);
  process.exit(1);
}
