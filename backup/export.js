// Daily backup: every daycare with its keys, members and trips, as one generic JSON file
// (the same shape any database can import: see docs/DATA.md). Read-only access, through GitHub's sign-in to Google.
// Usage: GOOGLE_TOKEN=<access token> node backup/export.js [daycare-id] > backup.json
const PROJECT = process.env.PROJECT || 'gan-tiyulim-db';
const ROOT = (process.env.FIRESTORE_URL || 'https://firestore.googleapis.com') + `/v1/projects/${PROJECT}/databases/(default)/documents`;
const H = process.env.GOOGLE_TOKEN ? { authorization: 'Bearer ' + process.env.GOOGLE_TOKEN } : { authorization: 'Bearer owner' };

const val = v => 'nullValue' in v ? null : 'booleanValue' in v ? v.booleanValue : 'integerValue' in v ? Number(v.integerValue)
  : 'doubleValue' in v ? v.doubleValue : 'stringValue' in v ? v.stringValue : 'timestampValue' in v ? v.timestampValue
  : 'arrayValue' in v ? (v.arrayValue.values || []).map(val) : 'mapValue' in v ? obj(v.mapValue.fields || {}) : null;
const obj = f => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, val(v)]));
const id = d => d.name.split('/').pop();

async function list(path) {
  const out = [];
  let page = '';
  do {
    const r = await fetch(`${ROOT}/${path}?pageSize=300${page ? '&pageToken=' + page : ''}`, { headers: H });
    if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`);
    const j = await r.json();
    out.push(...(j.documents || []).map(d => ({ id: id(d), ...obj(d.fields || {}) })));
    page = j.nextPageToken || '';
  } while (page);
  return out;
}

async function getOne(path) {
  const r = await fetch(`${ROOT}/${path}`, { headers: H });
  if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`);
  const d = await r.json();
  return { id: id(d), ...obj(d.fields || {}) };
}

(async () => {
  if (process.argv.length > 3) throw new Error('Usage: node backup/export.js [daycare-id]');
  const hasArg = process.argv.length === 3;
  const only = hasArg ? process.argv[2] : null;
  if (hasArg && !/^[a-z0-9]{8,40}$/.test(only)) throw new Error(`invalid daycare id: ${JSON.stringify(only)}`);
  const orgs = hasArg ? [await getOne(`orgs/${only}`)] : await list('orgs');
  for (const o of orgs) {
    o.keys = (await list(`orgs/${o.id}/keys`))[0] || null;
    o.members = await list(`orgs/${o.id}/members`);
    o.trips = await list(`orgs/${o.id}/trips`);
    o.rosters = await list(`orgs/${o.id}/rosters`);
    o.attendance = await list(`orgs/${o.id}/attendance`);
  }
  process.stdout.write(JSON.stringify({ format: 'ganim-backup', version: 1, project: PROJECT, exportedAt: new Date().toISOString(), orgs }, null, 1));
  console.error(`${orgs.length} daycares, ${orgs.reduce((a, o) => a + o.trips.length, 0)} trips`);
})().catch(e => { console.error(e.message); process.exit(1); });
