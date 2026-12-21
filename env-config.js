// Environment configuration for ganim (DEV vs local emulator vs PROD).
// Safety rule: production (gan-tiyulim-db) is ONLY selected on explicit production hostnames.
// Any localhost, 127.*, Android emulator host (10.0.2.2), preview channel, or unknown host defaults to DEV/emulator.

export const PROD_PROJECT_ID = 'gan-tiyulim-db';
export const DEV_PROJECT_ID = 'eilontomerrest';

export const PROD_HOSTS = Object.freeze([
  'ganim-app.web.app',
  'ganim-app.firebaseapp.com',
  'gan-tiyulim-db.web.app',
  'gan-tiyulim-db.firebaseapp.com',
]);

export const DEV_HOSTS = Object.freeze([
  'ganim-app-dev.web.app',
  'ganim-app-dev.firebaseapp.com',
  'eilontomerrest.web.app',
  'eilontomerrest.firebaseapp.com',
]);

// Dedicated DEV Firebase web app config (project: eilontomerrest, hosting site: ganim-app-dev).
// Keeping DEV credentials separate guarantees DEV never falls back to PROD keys.
// ntfy.sh refuses publishes from browsers, so web alerts go through this relay (relay/server.js on Render)
export const NTFY_RELAY = 'https://ganim-alerts.ganim-il.workers.dev/';

export const DEV_FIREBASE_CONFIG = Object.freeze({
  apiKey: 'AIzaSyCdbrWzoQIZuYDJqe53rvTVOKSf9rwEsCM',
  authDomain: `${DEV_PROJECT_ID}.firebaseapp.com`,
  projectId: DEV_PROJECT_ID,
  appId: '1:877725793399:web:360c00fca8119cf544da72',
  messagingSenderId: '877725793399',
  storageBucket: `${DEV_PROJECT_ID}.firebasestorage.app`,
});

export const PROD_FIREBASE_CONFIG = Object.freeze({
  apiKey: 'AIzaSyAPYghAqkjQskLZN1Cq_Xl3cBcI6hTEPQg',
  authDomain: `${PROD_PROJECT_ID}.firebaseapp.com`,
  projectId: PROD_PROJECT_ID,
  appId: '1:587808049298:web:677216571055820b207e4b',
});

export const EMULATOR_FIREBASE_CONFIG = Object.freeze({
  apiKey: 'demo-ganim-dev-emulator-key',
  authDomain: `${DEV_PROJECT_ID}.firebaseapp.com`,
  projectId: DEV_PROJECT_ID,
  appId: '1:000000000000:web:ganimdevemulator',
});

export function isLocalEmulatorHost(hostname) {
  const h = String(hostname || '').toLowerCase();
  return h === 'localhost' || h === '::1' || h === '10.0.2.2' || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h);
}

export function resolveEnv(hostname = (typeof location !== 'undefined' ? location.hostname : 'localhost')) {
  const h = String(hostname || '').toLowerCase();

  if (isLocalEmulatorHost(h)) {
    const emuHost = h === '10.0.2.2' ? '10.0.2.2' : '127.0.0.1';
    return {
      name: 'emulator',
      label: 'אמולטור מקומי (DEV)',
      isProd: false,
      appUrl: `http://${emuHost}:8080`,
      ntfyPrefix: 'gandev',
      firebase: EMULATOR_FIREBASE_CONFIG,
      emulators: {
        authUrl: `http://${emuHost}:9099`,
        firestoreHost: emuHost,
        firestorePort: 8085,
      },
    };
  }

  if (PROD_HOSTS.includes(h)) {
    return {
      name: 'prod',
      label: 'ייצור (PROD)',
      isProd: true,
      appUrl: 'https://ganim-app.web.app',
      ntfyPrefix: 'gan',
      ntfyRelay: NTFY_RELAY,
      firebase: PROD_FIREBASE_CONFIG,
      emulators: null,
    };
  }

  // Explicit DEV hosts and any unknown/preview host default safely to DEV (never PROD).
  return {
    name: 'dev',
    label: 'סביבת בדיקות (DEV)',
    isProd: false,
    appUrl: 'https://ganim-app-dev.web.app',
    installUrl: 'https://ganim-app-dev.web.app/install.html',
    ntfyPrefix: 'gandev',
    ntfyRelay: NTFY_RELAY,
    firebase: DEV_FIREBASE_CONFIG,
    emulators: null,
  };
}
