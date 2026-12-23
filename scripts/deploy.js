#!/usr/bin/env node
// Safe environment-gated deploy script for ganim.
// - `node scripts/deploy.js dev`  -> runs checks, deploys only to DEV (eilontomerrest / ganim-app-dev).
// - `node scripts/deploy.js prod --approve-prod` -> requires CONFIRM_PROD_DEPLOY=gan-tiyulim-db,
//   verifies no debug APK is allowed on prod, runs checks, then deploys to PROD (gan-tiyulim-db / ganim-app).
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { PROD_PROJECT_ID, DEV_PROJECT_ID, assertNotProduction } = require('./env-guard');

const DEV_ONLY_HOSTING_FILES = ['qa.html', 'dev-qa-personas.js', 'lab.html', 'lab.js'];

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const target = args[0];
const dryRun = args.includes('--dry-run');
const skipChecks = args.includes('--skip-checks');
const approveProd = args.includes('--approve-prod');

if (target !== 'dev' && target !== 'prod') {
  console.error('Usage: node scripts/deploy.js <dev|prod> [--approve-prod] [--dry-run] [--skip-checks]');
  process.exit(1);
}

function verifyNoDebugApkForProd() {
  const manifestPath = path.join(ROOT, 'apk', 'dev-apk.json');
  if (!fs.existsSync(manifestPath)) return;
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  if (manifest.allowOnProd === true && manifest.signedType !== 'release') {
    throw new Error(
      `SAFETY BLOCK: apk/dev-apk.json has allowOnProd=true with signedType="${manifest.signedType}". ` +
      'Only a release-signed APK may ever be allowed on production.'
    );
  }
  const prodPath = path.join(ROOT, 'apk', 'prod-apk.json');
  if (fs.existsSync(prodPath)) {
    const prod = JSON.parse(fs.readFileSync(prodPath, 'utf8'));
    if (prod.available && (prod.signedType !== 'release' || prod.env !== 'prod' || !/^https:\/\//.test(prod.url || ''))) {
      throw new Error('SAFETY BLOCK: apk/prod-apk.json must describe a release-signed production APK served over https.');
    }
  }
  const apkDir = path.join(ROOT, 'apk');
  const debugFiles = fs.readdirSync(apkDir).filter(f => f.endsWith('.apk') && /debug|dev|test/i.test(f));
  if (debugFiles.length > 0) {
    throw new Error(
      `SAFETY BLOCK: Found debug/test APK file(s) in apk/ (${debugFiles.join(', ')}). ` +
      'Remove debug APKs before deploying to production.'
    );
  }
}

function verifyDevWebConfigReady() {
  const envFile = path.join(ROOT, 'env-config.js');
  const src = fs.readFileSync(envFile, 'utf8');
  if (src.includes('DEV_FIREBASE_API_KEY_NOT_CONFIGURED') || src.includes('ganimdevnotconfigured')) {
    throw new Error(
      'SAFETY BLOCK: env-config.js still contains placeholder DEV Firebase credentials. ' +
      'Run `npm run bootstrap:dev` and commit the updated DEV_FIREBASE_CONFIG before deploying DEV.'
    );
  }
}

// APKs are hosted permanently on Firebase Hosting itself. The Spark plan
// refuses .apk files, so the APK is stored base64 in apk/*.apk.b64 and
// materialized here as apk/*.bin; firebase.json serves it with APK
// Content-Type and an attachment filename ending in .apk.
function materializeApk() {
  const name = target === 'prod' ? 'ganim-release' : 'ganim-dev-release';
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'apk', `${target}-apk.json`), 'utf8'));
  const b64 = fs.readFileSync(path.join(ROOT, 'apk', `${name}.apk.b64`), 'utf8');
  const buf = Buffer.from(b64.replace(/\s+/g, ''), 'base64');
  const sha = crypto.createHash('sha256').update(buf).digest('hex');
  if (manifest.sha256 && sha !== manifest.sha256) {
    throw new Error(`SAFETY BLOCK: ${name} APK sha256 ${sha} does not match manifest ${manifest.sha256}.`);
  }
  if (!dryRun) fs.writeFileSync(path.join(ROOT, 'apk', `${name}.bin`), buf);
  console.log(`Materialized apk/${name}.bin (${buf.length} bytes, sha256 verified)`);
}

function run(cmd, cmdArgs) {
  const pretty = `${cmd} ${cmdArgs.join(' ')}`;
  if (dryRun) {
    console.log(`[dry-run] ${pretty}`);
    return;
  }
  console.log(`> ${pretty}`);
  execFileSync(cmd, cmdArgs, { cwd: ROOT, stdio: 'inherit' });
}

try {
  if (target === 'dev') {
    assertNotProduction({
      projectId: DEV_PROJECT_ID,
      url: 'https://ganim-app-dev.web.app',
      action: 'deploy dev',
    });
    if (!dryRun) verifyDevWebConfigReady();
    if (!skipChecks) run('npm', ['test']);
    run('node', ['scripts/generate-icons.js']);
    materializeApk();
    run('firebase', ['deploy', '--only', 'hosting,firestore:rules,firestore:indexes', '-P', 'dev']);
    console.log('\nDEV deploy succeeded: https://ganim-app-dev.web.app');
  } else {
    if (!approveProd || process.env.CONFIRM_PROD_DEPLOY !== PROD_PROJECT_ID) {
      throw new Error(
        'SAFETY BLOCK: Production deployment requires explicit approval.\n' +
        `Run with both --approve-prod and CONFIRM_PROD_DEPLOY=${PROD_PROJECT_ID}.`
      );
    }
    verifyNoDebugApkForProd();
    if (!skipChecks) run('npm', ['test']);
    const prodConfigPath = path.join(ROOT, `.firebase-prod-deploy-${process.pid}.tmp.json`);
    const fbCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'firebase.json'), 'utf8'));
    fbCfg.hosting = {
      ...fbCfg.hosting,
      ignore: [...new Set([...(fbCfg.hosting.ignore || []), ...DEV_ONLY_HOSTING_FILES])],
    };
    if (!dryRun) fs.writeFileSync(prodConfigPath, JSON.stringify(fbCfg, null, 2));
    try {
      run('node', ['scripts/generate-icons.js']);
      materializeApk();
      run('firebase', ['deploy', '--config', prodConfigPath, '--only', 'hosting,firestore:rules,firestore:indexes', '-P', 'prod']);
    } finally {
      if (!dryRun && fs.existsSync(prodConfigPath)) fs.unlinkSync(prodConfigPath);
    }
    console.log('\nPROD deploy succeeded: https://ganim-app.web.app');
  }
} catch (err) {
  console.error(err.message || err);
  process.exit(1);
}
