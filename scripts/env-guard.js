// Shared safety guard preventing dev/test/seed/reset scripts from ever touching production.
'use strict';

const PROD_PROJECT_ID = 'gan-tiyulim-db';
const DEV_PROJECT_ID = 'gan-tiyulim-dev';

const PROD_HOSTS = Object.freeze([
  'ganim-app.web.app',
  'ganim-app.firebaseapp.com',
  'gan-tiyulim-db.web.app',
  'gan-tiyulim-db.firebaseapp.com',
]);

const DEV_HOSTS = Object.freeze([
  'ganim-app-dev.web.app',
  'ganim-app-dev.firebaseapp.com',
  'gan-tiyulim-dev.web.app',
  'gan-tiyulim-dev.firebaseapp.com',
]);

function extractHost(rawUrl) {
  if (!rawUrl) return '';
  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return String(rawUrl).toLowerCase();
  }
}

function isProductionTarget({ projectId, url, firestoreUrl, authUrl } = {}) {
  const pid = String(projectId || '').trim().toLowerCase();
  if (pid === PROD_PROJECT_ID) return true;
  if (pid.includes('prod') && pid !== DEV_PROJECT_ID) return true;

  for (const candidate of [url, firestoreUrl, authUrl]) {
    if (!candidate) continue;
    const raw = String(candidate).toLowerCase();
    if (raw.includes(PROD_PROJECT_ID)) return true;
    const host = extractHost(candidate);
    if (PROD_HOSTS.includes(host)) return true;
  }
  return false;
}

function assertNotProduction({ projectId, url, firestoreUrl, authUrl, action = 'operation' } = {}) {
  if (isProductionTarget({ projectId, url, firestoreUrl, authUrl })) {
    throw new Error(
      `SAFETY BLOCK: Refusing to run "${action}" against production (${PROD_PROJECT_ID}). ` +
      `Received projectId=${projectId || '(none)'}, url=${url || '(none)'}, firestoreUrl=${firestoreUrl || '(none)'}.`
    );
  }
  if (projectId && projectId !== DEV_PROJECT_ID) {
    throw new Error(
      `SAFETY BLOCK: "${action}" only allows the DEV project (${DEV_PROJECT_ID}), got "${projectId}".`
    );
  }
}

module.exports = {
  PROD_PROJECT_ID,
  DEV_PROJECT_ID,
  PROD_HOSTS,
  DEV_HOSTS,
  isProductionTarget,
  assertNotProduction,
};
