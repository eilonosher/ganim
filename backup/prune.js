// Deletes finished trips (back/cancel) older than N days (default 365). Never deletes open ('out') trips.
// Runs in dry-run mode unless --confirm is passed. Needs an owner's token (e.g. `gcloud auth print-access-token`).
// Usage: GOOGLE_TOKEN=<token> node backup/prune.js [--days=365] [--org=<daycare-id>] [--confirm]
const PROJECT = process.env.PROJECT || 'gan-tiyulim-db';
const DB = `projects/${PROJECT}/databases/(default)`;
const BASE = (process.env.FIRESTORE_URL || 'https://firestore.googleapis.com') + `/v1/${DB}`;
const H = { 'content-type': 'application/json', authorization: 'Bearer ' + (process.env.GOOGLE_TOKEN || 'owner') };

const num = v => v && ('integerValue' in v ? Number(v.integerValue) : 'doubleValue' in v ? v.doubleValue : null);
const str = v => v && 'stringValue' in v ? v.stringValue : null;

async function listDocs(path) {
  const out = [];
  let page = '';
  do {
    const r = await fetch(`${BASE}/documents/${path}?pageSize=300${page ? '&pageToken=' + page : ''}`, { headers: H });
    if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`);
    const j = await r.json();
    out.push(...(j.documents || []));
    page = j.nextPageToken || '';
  } while (page);
  return out;
}

(async () => {
  const args = process.argv.slice(2);
  const confirm = args.includes('--confirm');
  const daysArg = args.find(a => a.startsWith('--days='));
  const orgArg = args.find(a => a.startsWith('--org='));
  const days = daysArg ? Number(daysArg.slice(7)) : 365;
  if (!Number.isFinite(days) || days < 1) throw new Error('--days must be a positive number');
  const only = orgArg ? orgArg.slice(6) : null;
  if (only && !/^[a-z0-9]{8,40}$/.test(only)) throw new Error('invalid --org id');

  const cutoff = Date.now() - days * 86400000;
  const oids = only ? [only] : (await listDocs('orgs')).map(d => d.name.split('/').pop());

  const toDelete = [];
  for (const oid of oids) {
    const trips = await listDocs(`orgs/${oid}/trips`);
    for (const d of trips) {
      const f = d.fields || {};
      const status = str(f.status);
      const start = num(f.start);
      const at = num(f.at);
      if (status !== 'out' && start != null && start < cutoff && (at == null || at < cutoff)) {
        toDelete.push(d.name);
      }
    }
  }

  if (!confirm) {
    console.error(`[dry-run] would delete ${toDelete.length} finished trips older than ${days} days across ${oids.length} daycares. Pass --confirm to delete.`);
    return;
  }

  for (let i = 0; i < toDelete.length; i += 400) {
    const writes = toDelete.slice(i, i + 400).map(name => ({ delete: name }));
    const r = await fetch(`${BASE}/documents:commit`, { method: 'POST', headers: H, body: JSON.stringify({ writes }) });
    if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  }
  console.error(`deleted ${toDelete.length} finished trips older than ${days} days`);
})().catch(e => { console.error(e.message); process.exit(1); });
