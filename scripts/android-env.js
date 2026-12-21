#!/usr/bin/env node
// Resolves environment-specific Android build settings with DEV as the safe default.
// Usage:
//   node scripts/android-env.js [--env=dev|emulator|prod] [--gradle-args]
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const CONFIG_PATH = path.join(__dirname, '..', 'env', 'android-config.json');

function loadAndroidConfig(envName) {
  const cfg = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  const target = envName || cfg.defaultEnv || 'dev';
  const entry = cfg.environments[target];
  if (!entry) {
    throw new Error(`Unknown Android environment "${target}". Allowed: ${Object.keys(cfg.environments).join(', ')}`);
  }
  return entry;
}

function validateBuildAllowed(entry, envVars = process.env) {
  if (entry.requireReleaseSigning) {
    const hasKeystore = Boolean(envVars.ANDROID_KEYSTORE_PATH && envVars.ANDROID_KEY_ALIAS);
    if (!hasKeystore) {
      throw new Error(
        `SAFETY BLOCK: Refusing to prepare a "${entry.env}" (${entry.firebaseProjectId}) Android build without release signing. ` +
        'Set ANDROID_KEYSTORE_PATH and ANDROID_KEY_ALIAS (never publish an unsigned/debug APK to production).'
      );
    }
  }
  return true;
}

function formatGradleArgs(entry) {
  const args = [
    `-PappUrl=${entry.appUrl}`,
    `-PganimEnv=${entry.env}`,
    `-PapplicationIdSuffix=${entry.applicationIdSuffix}`,
  ];
  return args.join(' ');
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const envArg = args.find(a => a.startsWith('--env='));
  const envName = envArg ? envArg.slice('--env='.length) : undefined;
  const wantGradle = args.includes('--gradle-args');
  const validate = args.includes('--validate-build');

  try {
    const entry = loadAndroidConfig(envName);
    if (validate) validateBuildAllowed(entry);
    if (wantGradle) {
      process.stdout.write(formatGradleArgs(entry) + '\n');
    } else {
      process.stdout.write(JSON.stringify(entry, null, 2) + '\n');
    }
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}

module.exports = { loadAndroidConfig, validateBuildAllowed, formatGradleArgs };
